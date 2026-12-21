"""Spam-bot protection and HTTP security middleware."""
from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request
from fastapi.responses import RedirectResponse
from starlette.middleware.base import BaseHTTPMiddleware

from . import config

# ---------------------------------------------------------------------------
# Rate limiting (sliding window, per client IP + bucket)
# ---------------------------------------------------------------------------
_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    return (fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "unknown"))


def rate_limit(request: Request, bucket: str, limit: int, window_s: int) -> None:
    key = f"{bucket}:{client_ip(request)}"
    now = time.monotonic()
    with _lock:
        q = _hits[key]
        while q and now - q[0] > window_s:
            q.popleft()
        if len(q) >= limit:
            retry = int(window_s - (now - q[0])) + 1
            raise HTTPException(429, f"Too many attempts. Please wait {retry} seconds and try again.",
                                headers={"Retry-After": str(retry)})
        q.append(now)


def reset_rate_limits() -> None:  # used by tests
    with _lock:
        _hits.clear()


# ---------------------------------------------------------------------------
# HTTPS + security headers
# ---------------------------------------------------------------------------
CSP = "; ".join([
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
])
DOCS_PATHS = ("/docs", "/redoc", "/openapi.json")  # Swagger UI loads its own CDN assets


class SecurityMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        proto = request.headers.get("x-forwarded-proto", request.url.scheme)
        if config.FORCE_HTTPS and proto == "http":
            return RedirectResponse(str(request.url.replace(scheme="https")), status_code=308)
        response = await call_next(request)
        h = response.headers
        h.setdefault("X-Content-Type-Options", "nosniff")
        h.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        h.setdefault("X-Frame-Options", "DENY")
        h.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(), interest-cohort=()")
        h.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        if not request.url.path.startswith(DOCS_PATHS):
            h.setdefault("Content-Security-Policy", CSP)
        if config.FORCE_HTTPS:
            h.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        path = request.url.path
        if path.startswith("/assets/"):
            h["Cache-Control"] = "public, max-age=31536000, immutable"  # file names contain a content hash
        elif path.startswith("/api/"):
            h.setdefault("Cache-Control", "no-store")
        elif "Cache-Control" not in h:
            h["Cache-Control"] = "no-cache"
        return response
