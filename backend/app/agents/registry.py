from dataclasses import dataclass
from typing import Any, Callable, Dict

from sqlalchemy.orm import Session

from app.agents.learning_agent import run_learning_agent
from app.agents.placement_agent import run_placement_agent
from app.agents.planner_agent import run_planner_agent


@dataclass
class AgentSpec:
    name: str
    description: str
    handler: Callable[[Session, int, Dict[str, Any]], Dict[str, Any]]
    enabled: bool = True


AGENT_REGISTRY: Dict[str, AgentSpec] = {}


def register_agent(spec: AgentSpec) -> None:
    """Register an agent so it is automatically exposed to the LangGraph router."""
    AGENT_REGISTRY[spec.name] = spec


def _register_builtin_agents() -> None:
    register_agent(
        AgentSpec(
            name="placement",
            description=(
                "Placement Preparation Agent: generates interview roadmaps, identifies and saves skill gaps, "
                "suggests DSA practice problems, and generates technical/HR interview questions."
            ),
            handler=run_placement_agent,
            enabled=True,
        )
    )
    register_agent(
        AgentSpec(
            name="planner",
            description=(
                "Study Planner Agent: parses syllabi, builds deterministic day-by-day study schedules "
                "with revision slots, and saves plans & tasks to the database."
            ),
            handler=run_planner_agent,
            enabled=True,
        )
    )
    register_agent(
        AgentSpec(
            name="learning",
            description=(
                "Learning Assistant Agent: explains weak concepts adapted to student level, "
                "generates quizzes/flashcards, and answers questions from uploaded PDFs."
            ),
            handler=run_learning_agent,
            enabled=True,
        )
    )


_register_builtin_agents()


def get_enabled_agents() -> Dict[str, AgentSpec]:
    return {name: spec for name, spec in AGENT_REGISTRY.items() if spec.enabled}


def build_router_agent_descriptions() -> str:
    lines = []
    for name, spec in get_enabled_agents().items():
        lines.append(f"- {name}: {spec.description}")
    return "\n".join(lines)
