"""Anthropic adapter. Structured output via a forced tool call."""

from __future__ import annotations

from dataclasses import dataclass

from pydantic import BaseModel

from app.llm import MAX_TOKENS, LlmError, json_schema, parse


@dataclass(slots=True)
class AnthropicProvider:
    api_key: str
    model: str
    name: str = "anthropic"

    def _client(self):
        import anthropic

        return anthropic.Anthropic(api_key=self.api_key)

    def json[T: BaseModel](self, *, system: str, prompt: str, schema: type[T]) -> T:
        """Force a tool call whose input *is* the answer.

        A tool schema is the only way to make the shape mandatory rather than
        merely requested, which is what keeps a bad answer out of the PDF.
        """
        import anthropic

        tool = {
            "name": "respond",
            "description": "Return the result in the required shape.",
            "input_schema": json_schema(schema),
        }

        try:
            message = self._client().messages.create(
                model=self.model,
                max_tokens=MAX_TOKENS,
                system=system,
                messages=[{"role": "user", "content": prompt}],
                tools=[tool],
                tool_choice={"type": "tool", "name": "respond"},
            )
        except anthropic.APIError as error:
            raise LlmError(f"Anthropic request failed: {error}") from error

        for block in message.content:
            if getattr(block, "type", None) == "tool_use":
                return parse(schema, block.input, provider="Anthropic")

        raise LlmError("Anthropic returned no structured answer.")

    def text(self, *, system: str, prompt: str) -> str:
        import anthropic

        try:
            message = self._client().messages.create(
                model=self.model,
                max_tokens=MAX_TOKENS,
                system=system,
                messages=[{"role": "user", "content": prompt}],
            )
        except anthropic.APIError as error:
            raise LlmError(f"Anthropic request failed: {error}") from error

        return "".join(
            block.text for block in message.content if getattr(block, "type", None) == "text"
        ).strip()
