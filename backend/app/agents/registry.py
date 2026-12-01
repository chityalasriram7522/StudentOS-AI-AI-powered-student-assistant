from dataclasses import dataclass
from importlib import import_module
from pathlib import Path
from typing import Any, Callable, Dict

from sqlalchemy.orm import Session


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


def discover_agents() -> None:
    """
    Auto-discover any `*_agent.py` module in `app/agents/` that defines `AGENT_SPEC`.
    New agents (Coding Mentor, Career Guidance, Opportunity Finder) can be added by
    dropping in one `*_agent.py` file with an `AGENT_SPEC` object.
    """
    agents_dir = Path(__file__).resolve().parent
    for path in sorted(agents_dir.glob("*_agent.py")):
        module_name = f"app.agents.{path.stem}"
        mod = import_module(module_name)
        spec = getattr(mod, "AGENT_SPEC", None)
        if isinstance(spec, AgentSpec):
            register_agent(spec)


discover_agents()


def get_enabled_agents() -> Dict[str, AgentSpec]:
    return {name: spec for name, spec in AGENT_REGISTRY.items() if spec.enabled}


def build_router_agent_descriptions() -> str:
    lines = []
    for name, spec in get_enabled_agents().items():
        lines.append(f"- {name}: {spec.description}")
    return "\n".join(lines)
