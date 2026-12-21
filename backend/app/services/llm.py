"""LLM integration with an offline fallback.

Providers: Google Gemini API (default model Gemma 4 31B) through LangChain, an
OpenAI-compatible API, or the Anthropic Claude API.

Every prompt tells the model to keep the student's facts and never invent anything.
If no API key is configured, or the API call fails, the offline NLP engine is used,
so the app always works (useful for demos without internet / without a key).
"""
from __future__ import annotations

import json
import logging
import re
import time
from functools import lru_cache

import httpx

from .. import config

log = logging.getLogger("ai")

SYSTEM_PROMPT = (
    "You are an expert resume writer helping university students write resumes for internships "
    "and entry-level jobs. Rules you must always follow:\n"
    "1. Use ONLY facts the student supplied. Never invent skills, tools, numbers, employers, "
    "certifications, dates, results or experience.\n"
    "2. Improve clarity, grammar, tone and impact; start bullets with strong action verbs; "
    "keep bullets concise (one line, no trailing period); no first-person pronouns.\n"
    "3. Keep proper nouns and technology names correctly capitalised.\n"
    "4. Reply with exactly what is asked for, with no preamble."
)


def active_provider() -> str:
    p = config.AI_PROVIDER
    if p == "gemini" and config.GOOGLE_API_KEY:
        return "gemini"
    if p == "openai" and config.OPENAI_API_KEY:
        return "openai"
    if p == "anthropic" and config.ANTHROPIC_API_KEY:
        return "anthropic"
    if p == "auto":
        if config.GOOGLE_API_KEY:
            return "gemini"
        if config.OPENAI_API_KEY:
            return "openai"
        if config.ANTHROPIC_API_KEY:
            return "anthropic"
    return "offline"


def engine_label() -> str:
    p = active_provider()
    if p == "gemini":
        return f"AI: {_pretty_model(config.GEMINI_MODEL)} via LangGraph"
    if p == "openai":
        return f"LLM: {config.OPENAI_MODEL}"
    if p == "anthropic":
        return f"LLM: {config.ANTHROPIC_MODEL}"
    return "Offline NLP engine"


def _pretty_model(model_id: str) -> str:
    """gemma-4-31b-it -> Gemma 4 31B"""
    m = re.fullmatch(r"(gemma|gemini)-([\d.]+)-(\w+?)(?:-it)?", model_id)
    if not m:
        return model_id
    return f"{m.group(1).title()} {m.group(2)} {m.group(3).upper() if m.group(3)[:-1].isdigit() else m.group(3).title()}"


class LLMError(Exception):
    pass


def chat(prompt: str, max_tokens: int = 1200) -> str:
    """Send one prompt to the configured LLM and return its text. Raises LLMError."""
    provider = active_provider()
    if provider == "gemini":
        return _gemini_chat(prompt, max_tokens)
    try:
        if provider == "openai":
            r = httpx.post(
                f"{config.OPENAI_BASE_URL}/chat/completions",
                headers={"Authorization": f"Bearer {config.OPENAI_API_KEY}"},
                json={
                    "model": config.OPENAI_MODEL,
                    "messages": [{"role": "system", "content": SYSTEM_PROMPT},
                                 {"role": "user", "content": prompt}],
                    "temperature": 0.4,
                    "max_tokens": max_tokens,
                },
                timeout=config.AI_TIMEOUT_SECONDS,
            )
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"].strip()
        if provider == "anthropic":
            r = httpx.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": config.ANTHROPIC_API_KEY,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": config.ANTHROPIC_MODEL,
                    "max_tokens": max_tokens,
                    "system": SYSTEM_PROMPT,
                    "messages": [{"role": "user", "content": prompt}],
                },
                timeout=config.AI_TIMEOUT_SECONDS,
            )
            r.raise_for_status()
            return "".join(b.get("text", "") for b in r.json()["content"] if b.get("type") == "text").strip()
    except httpx.HTTPStatusError as e:
        raise LLMError(f"AI API returned {e.response.status_code}: {e.response.text[:200]}") from e
    except (httpx.HTTPError, KeyError, IndexError, ValueError) as e:
        raise LLMError(f"AI API call failed: {e}") from e
    raise LLMError("No AI provider configured")


# ---------------------------------------------------------------------------
# Google Gemini API (Gemma 4) through LangChain
# ---------------------------------------------------------------------------
@lru_cache(maxsize=8)
def _gemini_model(max_tokens: int):
    from langchain_google_genai import ChatGoogleGenerativeAI

    return ChatGoogleGenerativeAI(
        model=config.GEMINI_MODEL,
        google_api_key=config.GOOGLE_API_KEY,
        temperature=0.4,
        max_tokens=max_tokens,
        thinking_level="minimal",  # answer straight away: no hidden reasoning tokens to wait for
        timeout=config.GEMINI_TIMEOUT_SECONDS,
        max_retries=0,  # retried below, so busy (503) and rate-limit (429) replies back off
    )


def _message_text(msg) -> str:
    content = msg.content
    if isinstance(content, str):
        return content
    # A list of parts: keep the answer text, drop any "thinking" parts
    return "".join(p.get("text", "") if isinstance(p, dict) and p.get("type", "text") == "text" else
                   (p if isinstance(p, str) else "") for p in content)


# After a timeout or repeated "busy" replies, skip Gemini for a short while, so the other
# AI steps of the same request fall back to offline NLP at once instead of waiting again.
_cooldown_until = 0.0
COOLDOWN_SECONDS = 60


def _gemini_chat(prompt: str, max_tokens: int) -> str:
    from langchain_core.messages import HumanMessage

    # Gemma models on the Gemini API take no separate system instruction, so the rules lead the message
    return invoke_gemini([HumanMessage(content=f"{SYSTEM_PROMPT}\n\n---\n\n{prompt}")], max_tokens)


def invoke_gemini(messages: list, max_tokens: int = 1200, attempts: int = 3) -> str:
    """Send LangChain messages (text or text + image) to the Gemini API and return the reply text."""
    global _cooldown_until
    if not config.GOOGLE_API_KEY:
        raise LLMError("No Gemini API key configured")
    if time.monotonic() < _cooldown_until:
        raise LLMError("Gemini API was busy a moment ago; using offline NLP for now")
    last = ""
    for i in range(attempts):
        try:
            text = _message_text(_gemini_model(max_tokens).invoke(messages)).strip()
            if text:
                return text
            last = "empty reply"
        except Exception as e:  # the SDK raises its own error types
            last = str(e)
            busy = any(code in last for code in ("503", "429", "UNAVAILABLE", "RESOURCE_EXHAUSTED"))
            if not busy:  # timeouts, bad key, bad request: no point retrying
                if any(code in last.lower() for code in ("504", "deadline", "timed out", "timeout")):
                    _cooldown_until = time.monotonic() + COOLDOWN_SECONDS
                    raise LLMError("Gemini API took too long to answer") from e
                log.warning("Gemini call failed: %s", last[:200])
                raise LLMError(f"Gemini API call failed: {last[:160]}") from e
        if i < attempts - 1:
            time.sleep(1.5 * (2 ** i))
    _cooldown_until = time.monotonic() + COOLDOWN_SECONDS
    raise LLMError("Gemini API is busy right now (high demand)")


def chat_json(prompt: str, max_tokens: int = 2000):
    text = chat(prompt + "\n\nReturn ONLY valid JSON, no markdown fences.", max_tokens)
    m = re.search(r"\{.*\}|\[.*\]", text, re.S)
    if not m:
        raise LLMError("AI did not return JSON")
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError as e:
        raise LLMError(f"AI returned invalid JSON: {e}") from e


def strip_quotes(text: str) -> str:
    text = text.strip()
    if len(text) > 1 and text[0] == text[-1] and text[0] in "\"'":
        text = text[1:-1]
    return text.strip()
