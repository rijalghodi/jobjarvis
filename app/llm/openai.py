"""OpenAI adapter. Structured output via a response-format JSON schema."""

from __future__ import annotations

from dataclasses import dataclass

from pydantic import BaseModel

from app.llm import LlmError, json_schema, parse


@dataclass(slots=True)
class OpenAiProvider:
    api_key: str
    model: str
    name: str = "openai"

    def _client(self):
        import openai

        return openai.OpenAI(api_key=self.api_key)

    def _complete(self, *, system: str, prompt: str, response_format: dict | None) -> str:
        import openai

        kwargs: dict = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
        }
        if response_format is not None:
            kwargs["response_format"] = response_format

        try:
            completion = self._client().chat.completions.create(**kwargs)
        except openai.BadRequestError as error:
            # Newer models reject max_tokens, older ones reject max_completion_tokens,
            # and model ids move faster than this code: say which model refused.
            raise LlmError(f"OpenAI rejected the request for model {self.model}: {error}") from error
        except openai.APIError as error:
            raise LlmError(f"OpenAI request failed: {error}") from error

        choice = completion.choices[0].message.content if completion.choices else None
        if not choice:
            raise LlmError("OpenAI returned an empty answer.")

        return choice

    def json[T: BaseModel](self, *, system: str, prompt: str, schema: type[T]) -> T:
        content = self._complete(
            system=system,
            prompt=prompt,
            response_format={
                "type": "json_schema",
                "json_schema": {"name": "respond", "schema": json_schema(schema)},
            },
        )
        # Validated against the Pydantic model regardless: the schema is a request,
        # Pydantic is the guarantee.
        return parse(schema, content, provider="OpenAI")

    def text(self, *, system: str, prompt: str) -> str:
        return self._complete(system=system, prompt=prompt, response_format=None).strip()
