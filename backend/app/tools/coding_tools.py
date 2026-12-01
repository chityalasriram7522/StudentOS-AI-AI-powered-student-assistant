from typing import List, Optional
from pydantic import BaseModel

from app.core.cache import make_cache_key, ttl_cache_get, ttl_cache_set
from app.core.llm import generate_structured
from app.schemas.coding import (
    CodeExplainResponse,
    CodeReviewResponse,
    CodingProblemsResponse,
    HintResponse,
    RecommendedExercise,
)


def _normalize_difficulty(diff: str) -> str:
    mapping = {"easy": "beginner", "medium": "intermediate", "hard": "advanced"}
    return mapping.get(diff.lower(), diff.lower())


def generate_practice_problems(
    topic: str,
    difficulty: str = "beginner",
    language: str = "Java",
    count: int = 3,
) -> CodingProblemsResponse:
    norm_diff = _normalize_difficulty(difficulty)
    cache_key = make_cache_key("coding_problems_v2", {"t": topic.lower(), "d": norm_diff, "l": language, "c": count})
    cached = ttl_cache_get(cache_key)
    if cached is not None:
        return cached

    prompt = (
        f"You are a patient programming teacher creating {count} {norm_diff}-level coding exercises "
        f"on '{topic}' in {language}.\n"
        "STRICT RULES:\n"
        "- problem_statement: clear 2-3 sentences with constraints\n"
        "- example_io: 1 concrete Input -> Expected Output with brief 1-line explanation\n"
        "- hints: exactly 2 progressive hints that guide thinking WITHOUT giving away the solution\n"
        "- expected_complexity: e.g. 'O(n) time, O(1) space' (or query complexity for SQL)\n"
        "- solution_code: clean multi-line properly indented reference solution."
    )
    res = generate_structured(prompt, CodingProblemsResponse, temperature=0.15, max_output_tokens=2200)
    ttl_cache_set(cache_key, res, ttl_seconds=300)
    return res


def review_code(language: str, code: str, problem_title: str | None = None) -> CodeReviewResponse:
    """Static analysis & pedagogical review ONLY. Never executes submitted code."""
    ctx = f"Problem: {problem_title}\n" if problem_title else ""
    prompt = (
        f"You are an encouraging programming teacher statically reviewing a student's {language} code.\n"
        f"{ctx}"
        f"Submitted Code:\n```{language}\n{code[:12000]}\n```\n\n"
        "STRICT RULES:\n"
        "- NEVER execute code; analyze it statically.\n"
        "- syntax_errors: list syntax errors with `why_it_occurred` in plain beginner-friendly words.\n"
        "- logical_errors: list logical bugs/edge-case flaws with `why_it_occurred`.\n"
        "- bugs_and_edge_cases: 1-line summary strings of key issues.\n"
        "- line_by_line: explain the key lines in order (line_number, code_snippet, short explanation).\n"
        "- expected_output_trace: show a sample input -> expected output trace.\n"
        "- improvements: max 3 actionable tips.\n"
        "- weakness_tag: short 2-3 word concept name if score < 7 (e.g. 'Variable Scope', 'SQL Joins', 'Loop Bounds'), else null.\n"
        "- refactored_code: clean, properly formatted multi-line corrected code with newlines and indentation.\n"
        "- score (0-10) and passed (true if score >= 7 and no syntax/logical errors)."
    )
    return generate_structured(prompt, CodeReviewResponse, temperature=0.15, max_output_tokens=2200)


def explain_code_line_by_line(language: str, code: str) -> CodeExplainResponse:
    cache_key = make_cache_key("code_explain", {"l": language, "c": code.strip()})
    cached = ttl_cache_get(cache_key)
    if cached is not None:
        return cached

    prompt = (
        f"You are a programming teacher explaining this {language} code to a beginner.\n"
        f"Code:\n```{language}\n{code[:10000]}\n```\n\n"
        "Provide:\n"
        "- overview: 1-2 sentence plain-English summary of what the code does\n"
        "- line_by_line: clear explanation for each non-empty line\n"
        "- example_walkthrough: 1 sample input and exact expected output trace."
    )
    res = generate_structured(prompt, CodeExplainResponse, temperature=0.15, max_output_tokens=1600)
    ttl_cache_set(cache_key, res, ttl_seconds=300)
    return res


def get_teacher_hint(language: str, problem_title: str, current_code: str, hint_level: int = 1) -> HintResponse:
    prompt = (
        f"You are a programming teacher helping a student solve '{problem_title}' in {language}.\n"
        f"Hint Level Requested: {hint_level} of 3 (1=gentle nudge, 2=data structure/pattern clue, 3=step-by-step pseudocode).\n"
        f"Student's Current Attempt:\n```{language}\n{current_code[:6000]}\n```\n\n"
        "CRITICAL RULE: Do NOT reveal the complete final solution code! "
        "Give one encouraging hint matching the requested level, a tiny unrelated mini_example with expected output, "
        "and one guiding_question to help them take the next step."
    )
    return generate_structured(prompt, HintResponse, temperature=0.2, max_output_tokens=700)


def recommend_exercises_for_weaknesses(weaknesses: List[str], language: str = "Java") -> List[RecommendedExercise]:
    class RecList(BaseModel):
        recommendations: List[RecommendedExercise]

    target = weaknesses[:4] if weaknesses else ["Control Flow", "Arrays", "SQL Joins"]
    cache_key = make_cache_key("coding_recs", {"w": target, "l": language})
    cached = ttl_cache_get(cache_key)
    if cached is not None:
        return cached

    prompt = (
        f"Recommend 3 targeted {language} beginner/intermediate practice exercises to fix these student weaknesses: {target}.\n"
        "Keep title, target_weakness, and reason (1 short sentence) crisp."
    )
    res = generate_structured(prompt, RecList, temperature=0.15, max_output_tokens=700).recommendations
    ttl_cache_set(cache_key, res, ttl_seconds=300)
    return res
