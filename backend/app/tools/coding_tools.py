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
    prompt = (
        f"Generate {count} {difficulty}-difficulty DSA coding practice problems on '{topic}' "
        f"tailored for {language}.\n"
        "For each problem include: title, difficulty, pattern, concise problem_statement, "
        "example_io (input -> output), 2 progressive hints, and expected_complexity."
    )
    return generate_structured(prompt, CodingProblemsResponse)


def review_code(language: str, code: str, problem_title: str | None = None) -> CodeReviewResponse:
    ctx = f"Problem: {problem_title}\n" if problem_title else ""
    prompt = (
        f"You are a senior Coding Mentor reviewing a student's {language} solution.\n"
        f"{ctx}"
        f"Code:\n```{language}\n{code[:12000]}\n```\n\n"
        "Analyze time_complexity, space_complexity, bugs_and_edge_cases, concrete improvements, "
        "a clean refactored_code version, and an overall score from 0 to 10."
    )
    return generate_structured(prompt, CodeReviewResponse)
