"""One interface, two providers.

The provider is a setting, not a dependency: tailoring a resume is a well-specified
transformation, and which model performs it should be a dropdown rather than a
rewrite. Both adapters return *validated Pydantic objects*, never raw text, so a
malformed answer fails here instead of halfway through a LaTeX render.
"""

from __future__ import annotations

import json
import logging
from typing import Protocol

from pydantic import BaseModel, ValidationError
from sqlmodel import Session

from app import settings_store

log = logging.getLogger(__name__)

MAX_TOKENS = 4096


class LlmError(RuntimeError):
    """Something went wrong talking to the model. The message is shown to the user."""


class Provider(Protocol):
    name: str
    model: str

    def json[T: BaseModel](self, *, system: str, prompt: str, schema: type[T]) -> T: ...

    def text(self, *, system: str, prompt: str) -> str: ...


def provider_for(session: Session) -> Provider:
    """The active provider, ready to call, or an error explaining what is missing."""
    name = settings_store.provider(session)
    key = settings_store.api_key(session, name)
    model = settings_store.model(session, name)

    if not key:
        raise LlmError(
            f"No API key for {name}. Add one on the Settings screen, "
            f"or set {name.upper()}_API_KEY in the environment."
        )

    if name == "anthropic":
        from app.llm.anthropic import AnthropicProvider

        return AnthropicProvider(api_key=key, model=model)

    from app.llm.openai import OpenAiProvider

    return OpenAiProvider(api_key=key, model=model)


def parse[T: BaseModel](schema: type[T], payload: object, *, provider: str) -> T:
    """Validate a model's answer, with a message that names the real problem."""
    if isinstance(payload, str):
        try:
            payload = json.loads(payload)
        except json.JSONDecodeError as error:
            raise LlmError(f"{provider} returned text that is not JSON: {error}") from error

    try:
        return schema.model_validate(payload)
    except ValidationError as error:
        raise LlmError(f"{provider} returned JSON that does not fit the schema: {error}") from error


def json_schema(schema: type[BaseModel]) -> dict:
    """A JSON Schema both providers accept, with the refs they cannot follow inlined."""
    raw = schema.model_json_schema()
    definitions = raw.pop("$defs", {})

    def inline(node: object) -> object:
        if isinstance(node, dict):
            if "$ref" in node:
                name = str(node["$ref"]).rsplit("/", 1)[-1]
                return inline(definitions.get(name, {}))
            return {key: inline(value) for key, value in node.items()}
        if isinstance(node, list):
            return [inline(item) for item in node]
        return node

    return inline(raw)  # type: ignore[return-value]
