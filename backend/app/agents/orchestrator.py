import json
import logging
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Any, Dict, List, Optional, TypedDict

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agents.registry import build_router_agent_descriptions, get_enabled_agents
from app.core.llm import generate_structured, generate_text  # noqa: F401 - kept for mock compatibility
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
        "If interview prep + study schedule + concept learning are needed, order as ['placement', 'planner', 'learning'].\n"
        "3. Extract structured parameters (days, topic, weak_area, hours_per_day, target_role).\n"
        "4. If the request is a greeting or too ambiguous to act on, set needs_clarification=true and provide a short clarification_question."
    )
    return generate_structured(prompt, RouterDecisionSchema, max_output_tokens=400)


def _format_deterministic_synthesis(results: Dict[str, Any]) -> str:
    """Instant (<1ms), 100% factual synthesis directly from structured agent outputs."""
    sections: List[str] = []

    placement = results.get("placement")
    if isinstance(placement, dict):
        roadmap = placement.get("roadmap") or {}
        gaps = roadmap.get("identified_gaps") or []
        questions = placement.get("practice_questions") or []
        lines = ["Placement & Skill Gaps"]
        if gaps:
            lines.append(f"• Identified Skill Gaps: {', '.join(gaps[:5])}")
        for m in (roadmap.get("milestones") or [])[:3]:
            tasks = "; ".join((m.get("tasks") or [])[:2])
            lines.append(f"• {m.get('phase')}: {m.get('focus')} ({tasks})")
        if questions:
            lines.append(f"• Practice Questions: {' | '.join(questions[:3])}")
        sections.append("\n".join(lines))

    planner = results.get("planner")
    if isinstance(planner, dict):
        plan = planner.get("plan")
        if plan:
            tasks = plan.get("tasks") or []
            lines = [f"Study Plan Saved: {plan.get('title')} (Exam: {plan.get('exam_date')}, {plan.get('daily_hours')} hrs/day)"]
            for t in tasks[:5]:
                lines.append(f"• {t.get('date')}: {t.get('title')} ({t.get('duration_min')}m, {t.get('task_type')})")
            if len(tasks) > 5:
                lines.append(f"• ...plus {len(tasks) - 5} more scheduled tasks in Study Planner.")
            sections.append("\n".join(lines))
        else:
            sections.append(f"Study Planner\n• {planner.get('summary', 'Ready when you upload your syllabus.')}")

    learning = results.get("learning")
    if isinstance(learning, dict):
        lines = ["Learning & Diagnostic Quiz"]
        if learning.get("explanation"):
            lines.append(f"• {learning['explanation']}")
        quiz = learning.get("quiz") or {}
        if quiz.get("title"):
            lines.append(f"• Saved Quiz: {quiz['title']} ({len(quiz.get('questions') or [])} questions)")
        sections.append("\n".join(lines))

    for name, res in results.items():
        if name in ("placement", "planner", "learning"):
            continue
        if isinstance(res, dict):
            sections.append(f"{name.replace('_', ' ').title()}\n• {res.get('summary', 'Completed.')}")

    return "\n\n".join(sections)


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

    def _execute_single_agent(agent_name: str, state_snapshot: Dict[str, Any]) -> tuple[str, Dict[str, Any], int, str]:
        spec = enabled_agents[agent_name]
        start_ts = time.perf_counter()
        status_str = "success"
        try:
            with SessionLocal() as agent_db:
                output_payload = spec.handler(agent_db, state_snapshot["user_id"], state_snapshot)
        except Exception as exc:
            logger.exception("Agent '%s' failed: %s", agent_name, exc)
            status_str = "error"
            output_payload = {
                "summary": f"The {agent_name} agent encountered an issue and could not complete.",
                "error": str(exc),
            }
        latency_ms = int((time.perf_counter() - start_ts) * 1000)
        return agent_name, output_payload, latency_ms, status_str

    def node_run_agents(state: OrchestratorState) -> Dict[str, Any]:
        results: Dict[str, Any] = {}
        selected = [a for a in state["selected_agents"] if a in enabled_agents]
        if not selected:
            return {"agent_results": results}

        # Wave 1: run all non-planner agents in parallel (placement, learning, coding_mentor, career, opportunities)
        wave1 = [a for a in selected if a != "planner"]
        wave2 = [a for a in selected if a == "planner"]

        def _record_run(agent_name: str, output_payload: Dict[str, Any], latency_ms: int, status_str: str):
            results[agent_name] = output_payload
            db.add(
                AgentRun(
                    user_id=state["user_id"],
                    session_id=state["session_id"],
                    agent=agent_name,
                    input=json.dumps({"message": state["message"], "extracted_params": state["extracted_params"]}),
                    output=json.dumps(output_payload)[:8000],
                    latency_ms=latency_ms,
                    status=status_str,
                )
            )
            db.commit()

        if wave1:
            base_snapshot = dict(state)
            base_snapshot["agent_results"] = dict(results)
            with ThreadPoolExecutor(max_workers=len(wave1)) as pool:
                futures = {pool.submit(_execute_single_agent, name, base_snapshot): name for name in wave1}
                for fut, name in futures.items():
                    try:
                        ag_name, out, lat, st = fut.result(timeout=AGENT_TIMEOUT_SECONDS)
                        _record_run(ag_name, out, lat, st)
                    except FuturesTimeoutError:
                        _record_run(
                            name,
                            {"summary": f"The {name} agent timed out.", "error": "timeout"},
                            AGENT_TIMEOUT_SECONDS * 1000,
                            "timeout",
                        )

        # Wave 2: planner runs after wave 1 so it can schedule placement's roadmap
        for name in wave2:
            snap = dict(state)
            snap["agent_results"] = dict(results)
            ag_name, out, lat, st = _execute_single_agent(name, snap)
            _record_run(ag_name, out, lat, st)

        return {"agent_results": results}

    def node_synthesizer(state: OrchestratorState) -> Dict[str, Any]:
        if state.get("needs_clarification") and state.get("clarification_question"):
            return {"final_response": state["clarification_question"]}

        results = state.get("agent_results", {})
        if not results:
            return {
                "final_response": "I couldn't match an agent to that request. Try asking for a study plan, placement prep, or concept explanation."
            }

        return {"final_response": _format_deterministic_synthesis(results)}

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
