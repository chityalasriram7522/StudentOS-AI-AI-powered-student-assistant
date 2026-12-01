import json
import logging
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Any, Dict, List, Optional, TypedDict

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agents.registry import build_router_agent_descriptions, get_enabled_agents
from app.core.llm import generate_structured, generate_text
from app.db import SessionLocal
from app.memory.store import extract_and_save_memory, load_memory
from app.models import AgentRun, ChatMessage

logger = logging.getLogger("studentos.orchestrator")

AGENT_TIMEOUT_SECONDS = 45


class ExtractedParamsSchema(BaseModel):
    days: Optional[int] = None
    topic: Optional[str] = None
    weak_area: Optional[str] = None
    hours_per_day: Optional[float] = None
    target_role: Optional[str] = None


class RouterDecisionSchema(BaseModel):
    intent: str
    agents: List[str] = Field(default_factory=list)
    extracted_params: ExtractedParamsSchema = Field(default_factory=ExtractedParamsSchema)
    needs_clarification: bool = False
    clarification_question: Optional[str] = None


class OrchestratorState(TypedDict):
    user_id: int
    session_id: str
    message: str
    memory_context: Dict[str, str]
    intent: str
    selected_agents: List[str]
    extracted_params: Dict[str, Any]
    needs_clarification: bool
    clarification_question: str
    agent_results: Dict[str, Any]
    final_response: str


def _parse_router_decision(message: str, memory_context: Dict[str, str]) -> RouterDecisionSchema:
    agent_list_text = build_router_agent_descriptions()
    prompt = (
        "You are the central StudentOS AI Orchestrator Router.\n"
        "Available specialized agents:\n"
        f"{agent_list_text}\n\n"
        f"Student Memory Context: {json.dumps(memory_context)}\n"
        f"Student Request: {message}\n\n"
        "Instructions:\n"
        "1. Determine the student's intent.\n"
        "2. Select an ordered list of agent names from the available agents above. "
        "Note dependencies: if interview prep + study schedule + concept learning are needed, "
        "order them as ['placement', 'planner', 'learning'].\n"
        "3. Extract structured parameters (days, topic, weak_area, hours_per_day, target_role).\n"
        "4. If the request is genuinely too ambiguous to act on, set needs_clarification=true and provide a concise clarification_question."
    )
    return generate_structured(prompt, RouterDecisionSchema)


def run_orchestrator(db: Session, user_id: int, session_id: str, message: str) -> OrchestratorState:
    enabled_agents = get_enabled_agents()

    def node_load_memory(state: OrchestratorState) -> Dict[str, Any]:
        mem = load_memory(db, state["user_id"])
        return {"memory_context": mem}

    def node_router(state: OrchestratorState) -> Dict[str, Any]:
        decision = _parse_router_decision(state["message"], state["memory_context"])
        valid_agents = [a for a in decision.agents if a in enabled_agents]
        return {
            "intent": decision.intent,
            "selected_agents": valid_agents,
            "extracted_params": decision.extracted_params.model_dump(exclude_none=True),
            "needs_clarification": decision.needs_clarification,
            "clarification_question": decision.clarification_question or "",
        }

    def node_run_agents(state: OrchestratorState) -> Dict[str, Any]:
        results: Dict[str, Any] = {}
        current_state = dict(state)
        current_state["agent_results"] = results

        for agent_name in state["selected_agents"]:
            spec = enabled_agents.get(agent_name)
            if not spec:
                continue
            start_ts = time.perf_counter()
            status_str = "success"
            output_payload: Dict[str, Any]

            def _invoke():
                with SessionLocal() as agent_db:
                    return spec.handler(agent_db, state["user_id"], current_state)

            try:
                with ThreadPoolExecutor(max_workers=1) as pool:
                    fut = pool.submit(_invoke)
                    output_payload = fut.result(timeout=AGENT_TIMEOUT_SECONDS)
            except FuturesTimeoutError:
                status_str = "timeout"
                output_payload = {
                    "summary": f"The {agent_name} agent timed out. Please try again with a narrower request.",
                    "error": "timeout",
                }
            except Exception as exc:
                logger.exception("Agent '%s' failed: %s", agent_name, exc)
                status_str = "error"
                output_payload = {
                    "summary": f"The {agent_name} agent encountered an issue and could not complete.",
                    "error": str(exc),
                }

            latency_ms = int((time.perf_counter() - start_ts) * 1000)
            results[agent_name] = output_payload
            current_state["agent_results"] = results

            db.add(
                AgentRun(
                    user_id=state["user_id"],
                    session_id=state["session_id"],
                    agent=agent_name,
                    input=json.dumps(
                        {
                            "message": state["message"],
                            "extracted_params": state["extracted_params"],
                        }
                    ),
                    output=json.dumps(output_payload)[:8000],
                    latency_ms=latency_ms,
                    status=status_str,
                )
            )
            db.commit()

        return {"agent_results": results}

    def node_synthesizer(state: OrchestratorState) -> Dict[str, Any]:
        if state.get("needs_clarification") and state.get("clarification_question"):
            return {"final_response": state["clarification_question"]}

        results = state.get("agent_results", {})
        if not results:
            return {
                "final_response": "I couldn't match an agent to that request. Try asking for a study plan, placement prep, or concept explanation."
            }

        prompt = (
            "You are StudentOS AI Synthesizer. Produce a CRISP, ACCURATE, scannable summary of ONLY what the agents actually did and saved.\n"
            "STRICT RULES:\n"
            "- Maximum 220 words total. No filler, no generic pep talks, no repeating the prompt.\n"
            "- Report ONLY exact facts, dates, titles, counts, and questions present in Agent Results below.\n"
            "- Use short sections with bullet points:\n"
            "  • Plan: exact plan title, exam date, and daily task highlights (if planner ran)\n"
            "  • Placement & Skill Gaps: identified gaps + top 2-3 practice questions (if placement ran)\n"
            "  • Learning & Quiz: 2-sentence core takeaway + quiz title/question count (if learning ran)\n"
            "  • Other Agents: 1-2 line exact summary for any other agent that ran\n\n"
            f"Student Request: {state['message']}\n\n"
            f"Agent Results (JSON):\n{json.dumps(results)[:16000]}"
        )
        try:
            combined = generate_text(prompt, temperature=0.15)
        except Exception as exc:
            logger.warning("Synthesizer LLM failed, falling back to deterministic summary: %s", exc)
            combined = "\n\n".join(
                f"**{name.title()} Agent**: {res.get('summary', 'Completed.')}"
                for name, res in results.items()
            )
        return {"final_response": combined}

    def node_save_memory(state: OrchestratorState) -> Dict[str, Any]:
        if state.get("needs_clarification") and not state.get("final_response"):
            state["final_response"] = state.get("clarification_question", "Could you clarify your request?")

        extract_and_save_memory(
            db=db,
            user_id=state["user_id"],
            extracted_params=state.get("extracted_params", {}),
            agent_results=state.get("agent_results", {}),
        )
        db.add(
            ChatMessage(
                user_id=state["user_id"],
                session_id=state["session_id"],
                role="user",
                content=state["message"],
            )
        )
        db.add(
            ChatMessage(
                user_id=state["user_id"],
                session_id=state["session_id"],
                role="assistant",
                content=state["final_response"],
                agents_used=state.get("selected_agents", []),
            )
        )
        db.commit()
        return {}

    def route_after_router(state: OrchestratorState) -> str:
        if state.get("needs_clarification"):
            return "save_memory"
        return "run_agents"

    graph = StateGraph(OrchestratorState)
    graph.add_node("load_memory", node_load_memory)
    graph.add_node("router", node_router)
    graph.add_node("run_agents", node_run_agents)
    graph.add_node("synthesizer", node_synthesizer)
    graph.add_node("save_memory", node_save_memory)

    graph.add_edge(START, "load_memory")
    graph.add_edge("load_memory", "router")
    graph.add_conditional_edges(
        "router",
        route_after_router,
        {"save_memory": "save_memory", "run_agents": "run_agents"},
    )
    graph.add_edge("run_agents", "synthesizer")
    graph.add_edge("synthesizer", "save_memory")
    graph.add_edge("save_memory", END)

    app_graph = graph.compile()
    initial_state: OrchestratorState = {
        "user_id": user_id,
        "session_id": session_id,
        "message": message,
        "memory_context": {},
        "intent": "",
        "selected_agents": [],
        "extracted_params": {},
        "needs_clarification": False,
        "clarification_question": "",
        "agent_results": {},
        "final_response": "",
    }
    return app_graph.invoke(initial_state)
