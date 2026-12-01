import json
import logging
import time
from functools import lru_cache
from typing import Type, TypeVar

from google import genai
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.config import get_settings

logger = logging.getLogger("studentos.llm")

T = TypeVar("T", bound=BaseModel)


class LLMError(RuntimeError):
    """Raised when Gemini calls fail or return unrecoverable invalid output."""


@lru_cache(maxsize=4)
def _cached_client(api_key: str) -> genai.Client:
    return genai.Client(api_key=api_key)


def _get_client() -> genai.Client:
    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        raise LLMError("GEMINI_API_KEY is not configured.")
    return _cached_client(settings.GEMINI_API_KEY)


def _retry_call(fn, max_attempts: int = 3, base_delay: float = 0.4):
    last_exc: Exception | None = None
    for attempt in range(1, max_attempts + 1):
        try:
            return fn()
        except Exception as exc:
            last_exc = exc
            if attempt == max_attempts:
                break
            delay = base_delay * (2 ** (attempt - 1))
            logger.warning("Gemini call failed (attempt %d/%d): %s; retrying in %.1fs", attempt, max_attempts, exc, delay)
            time.sleep(delay)
    raise LLMError(f"Gemini call failed after {max_attempts} attempts: {last_exc}") from last_exc


def generate_text(
    prompt: str,
    system_instruction: str | None = None,
    temperature: float = 0.3,
    max_output_tokens: int = 1024,
) -> str:
    settings = get_settings()
    client = _get_client()
    config = types.GenerateContentConfig(
        temperature=temperature,
        system_instruction=system_instruction,
        max_output_tokens=max_output_tokens,
    )

    def _call():
        resp = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=config,
        )
        return (resp.text or "").strip()

    return _retry_call(_call)


def _strip_json_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def generate_structured(
    prompt: str,
    schema: Type[T],
    system_instruction: str | None = None,
    temperature: float = 0.15,
    max_output_tokens: int = 1600,
) -> T:
    settings = get_settings()
    client = _get_client()
    config = types.GenerateContentConfig(
        temperature=temperature,
        system_instruction=system_instruction,
        response_mime_type="application/json",
        response_schema=schema,
        max_output_tokens=max_output_tokens,
    )

    def _call():
        resp = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=config,
        )
        return resp.text or ""

    raw_text = _retry_call(_call)
    cleaned = _strip_json_fences(raw_text)
    try:
        return schema.model_validate_json(cleaned)
    except (ValidationError, json.JSONDecodeError) as first_err:
        logger.warning("Structured output validation failed, attempting single repair: %s", first_err)
        repair_prompt = (
            "The following JSON failed schema validation.\n"
            f"Validation error: {first_err}\n"
            f"Target JSON schema: {json.dumps(schema.model_json_schema())}\n"
            f"Broken output:\n{raw_text}\n\n"
            "Return ONLY valid JSON matching the target schema."
        )

        def _repair_call():
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=repair_prompt,
                config=types.GenerateContentConfig(
                    temperature=0.0,
                    response_mime_type="application/json",
                    response_schema=schema,
                    max_output_tokens=max_output_tokens,
                ),
            )
            return resp.text or ""

        repaired_text = _strip_json_fences(_retry_call(_repair_call))
        try:
            return schema.model_validate_json(repaired_text)
        except (ValidationError, json.JSONDecodeError) as second_err:
            raise LLMError(f"Model returned invalid JSON after repair: {second_err}") from second_err


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    settings = get_settings()
    client = _get_client()
    embeddings: list[list[float]] = []

    batch_size = 50
    for i in range(0, len(texts), batch_size):
        batch = texts[i : i + batch_size]

        def _call(b=batch):
            resp = client.models.embed_content(
                model=settings.EMBEDDING_MODEL,
                contents=b,
            )
            return [list(e.values) for e in resp.embeddings]

        embeddings.extend(_retry_call(_call))
    return embeddings
