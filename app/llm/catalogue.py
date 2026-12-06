"""What models the account can actually use, asked of the provider.

Model ids move faster than any list that could be shipped here, and a typo in a
model id fails at the worst moment — halfway through tailoring a resume. Both
providers publish the account's own list, so the setting is a menu rather than a
free-text field.
"""

from __future__ import annotations

import httpx

from app.llm import LlmError

TIMEOUT = httpx.Timeout(20.0)

ANTHROPIC_URL = "https://api.anthropic.com/v1/models"
OPENAI_URL = "https://api.openai.com/v1/models"

# OpenAI lists every model on the account, most of which cannot hold a
# conversation: embeddings, speech, images, moderation. Offering them would be
# offering a choice that fails on use.
NOT_CHAT = (
    "embedding",
    "whisper",
    "tts",
    "dall-e",
    "moderation",
    "audio",
    "image",
    "realtime",
    "transcribe",
    "sora",
    "omni-moderation",
)


class Model(dict):
    """A plain dict so FastAPI serialises it without another schema class."""


def models(provider: str, api_key: str) -> list[dict]:
    """The models this key can use, newest first. Raises LlmError on refusal."""
    if provider == "anthropic":
        return _anthropic(api_key)
    if provider == "openai":
        return _openai(api_key)
    raise LlmError(f"Unknown provider: {provider}")


def _anthropic(api_key: str) -> list[dict]:
    payload = _get(
        ANTHROPIC_URL,
        headers={"x-api-key": api_key, "anthropic-version": "2023-06-01"},
        params={"limit": 100},
        provider="Anthropic",
    )
    return [
        {"id": entry["id"], "label": entry.get("display_name") or entry["id"]}
        for entry in payload.get("data", [])
    ]


def _openai(api_key: str) -> list[dict]:
    payload = _get(
        OPENAI_URL,
        headers={"Authorization": f"Bearer {api_key}"},
        params=None,
        provider="OpenAI",
    )
    entries = [
        entry
        for entry in payload.get("data", [])
        if not any(word in entry.get("id", "") for word in NOT_CHAT)
    ]
    # The list comes back unordered; newest first is the useful order here.
    entries.sort(key=lambda entry: entry.get("created", 0), reverse=True)
    return [{"id": entry["id"], "label": entry["id"]} for entry in entries]


def _get(url: str, *, headers: dict, params: dict | None, provider: str) -> dict:
    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            response = client.get(url, headers=headers, params=params)
    except httpx.HTTPError as error:
        raise LlmError(f"Could not reach {provider}: {error}") from error

    if response.status_code == 401:
        raise LlmError(f"{provider} rejected the API key.")
    if response.status_code >= 400:
        raise LlmError(f"{provider} returned {response.status_code}: {response.text[:200]}")

    return response.json()
