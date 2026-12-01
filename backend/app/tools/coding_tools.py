from app.core.cache import make_cache_key, ttl_cache_get, ttl_cache_set
from app.core.llm import generate_structured
from app.schemas.coding import (
    CodeReviewResponse,
    CodingProblemsResponse,
)


def generate_practice_problems(
    topic: str,
    difficulty: str = "medium",
    language: str = "Java",
    count: int = 3,
) -> CodingProblemsResponse:
    cache_key = make_cache_key("coding_problems", {"t": topic.lower(), "d": difficulty, "l": language.lower(), "c": count})
    cached = ttl_cache_get(cache_key)
    if cached is not None:
        return cached

    prompt = (
        f"Generate {count} {difficulty}-difficulty DSA coding practice problems on '{topic}' "
        f"tailored for {language}.\n"
        "KEEP EVERY FIELD CRISP & ACCURATE:\n"
        "- problem_statement: max 2-3 sentences with exact constraints\n"
        "- example_io: 1 clean Input -> Output example\n"
        "- hints: exactly 2 short 1-line hints\n"
        "- expected_complexity: e.g. 'O(n) time, O(n) space'"
    )
    res = generate_structured(prompt, CodingProblemsResponse, temperature=0.15)
    ttl_cache_set(cache_key, res, ttl_seconds=300)
    return res


def review_code(language: str, code: str, problem_title: str | None = None) -> CodeReviewResponse:
    ctx = f"Problem: {problem_title}\n" if problem_title else ""
    prompt = (
        f"You are a senior Coding Mentor reviewing a student's {language} solution.\n"
        f"{ctx}"
        f"Code:\n```{language}\n{code[:12000]}\n```\n\n"
        "Be strictly accurate and concise:\n"
        "- exact time_complexity & space_complexity (Big-O + 1-line reason)\n"
        "- bugs_and_edge_cases: max 3 crisp 1-line items\n"
        "- improvements: max 3 crisp 1-line items\n"
        "- clean refactored_code and realistic score (0-10)."
    )
    return generate_structured(prompt, CodeReviewResponse, temperature=0.15)
