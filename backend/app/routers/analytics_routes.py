"""First-party, privacy-friendly analytics.

Events are only sent by the browser after the visitor accepts analytics in the
cookie banner. We store: event name, page path, referring website (host only),
a random per-browser id that is hashed again here, and mobile/desktop.
No IP address, no account id, no third-party scripts.
"""
import hashlib
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

import hmac

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import config
from ..database import get_db
from ..models import AnalyticsEvent
from ..schemas import AnalyticsEventIn
from ..security import client_ip, rate_limit

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


def owner_only(request: Request) -> None:
    """The stats page is for the site owner: send X-Stats-Key = STATS_KEY from backend/.env,
    or, when no key is set, open it on the computer that runs the server."""
    key = request.headers.get("x-stats-key", "")
    if config.STATS_KEY:
        if not hmac.compare_digest(key, config.STATS_KEY):
            raise HTTPException(403, "Enter the stats key from backend/.env (STATS_KEY).")
        return
    local = client_ip(request) in ("127.0.0.1", "::1", "localhost", "testclient")
    if not local or request.headers.get("x-forwarded-for"):
        raise HTTPException(403, "Analytics can only be opened on the server's own computer. Set STATS_KEY in backend/.env to open it elsewhere.")
RETENTION_DAYS = 180


@router.post("/event", status_code=204)
def record(body: AnalyticsEventIn, request: Request, db: Session = Depends(get_db)):
    rate_limit(request, "analytics", limit=120, window_s=60)
    if request.headers.get("dnt") == "1" or request.headers.get("sec-gpc") == "1":
        return Response(status_code=204)  # respect Do Not Track / Global Privacy Control
    path = body.path.split("?")[0].split("#")[0][:200] or "/"
    ref = urlparse(body.referrer).hostname or ""
    if ref and ref in config.SITE_URL:
        ref = ""  # internal navigation
    ua = request.headers.get("user-agent", "").lower()
    device = "mobile" if any(k in ua for k in ("mobi", "android", "iphone")) else "desktop"
    sess = hashlib.sha256((config.SECRET_KEY + body.session).encode()).hexdigest()[:32] if body.session else ""
    db.add(AnalyticsEvent(event=body.event, path=path, referrer_host=ref[:200], session_hash=sess, device=device))
    # keep the table small: drop events older than the retention period
    cutoff = datetime.now(timezone.utc) - timedelta(days=RETENTION_DAYS)
    db.query(AnalyticsEvent).filter(AnalyticsEvent.created_at < cutoff).delete()
    db.commit()
    return Response(status_code=204)


@router.get("/summary")
def summary(request: Request, days: int = 30, db: Session = Depends(get_db)):
    owner_only(request)
    days = max(1, min(days, RETENTION_DAYS))
    since = datetime.now(timezone.utc) - timedelta(days=days)
    q = select(AnalyticsEvent).where(AnalyticsEvent.created_at >= since)
    base = q.subquery()

    def count(where=None):
        stmt = select(func.count()).select_from(base)
        return db.scalar(stmt.where(where) if where is not None else stmt) or 0

    pv = base.c.event == "pageview"
    top_pages = db.execute(select(base.c.path, func.count()).where(pv).group_by(base.c.path)
                           .order_by(func.count().desc()).limit(10)).all()
    referrers = db.execute(select(base.c.referrer_host, func.count()).where(pv, base.c.referrer_host != "")
                           .group_by(base.c.referrer_host).order_by(func.count().desc()).limit(10)).all()
    events = db.execute(select(base.c.event, func.count()).group_by(base.c.event)).all()
    devices = db.execute(select(base.c.device, func.count()).where(pv).group_by(base.c.device)).all()
    daily = db.execute(select(func.date(base.c.created_at), func.count()).where(pv)
                       .group_by(func.date(base.c.created_at)).order_by(func.date(base.c.created_at))).all()
    visitors = db.scalar(select(func.count(func.distinct(base.c.session_hash))).where(pv, base.c.session_hash != "")) or 0
    return {
        "days": days,
        "pageviews": count(pv),
        "visitors": visitors,
        "events": {e: c for e, c in events},
        "top_pages": [{"path": p, "views": c} for p, c in top_pages],
        "referrers": [{"host": h, "views": c} for h, c in referrers],
        "devices": {d: c for d, c in devices},
        "daily": [{"date": str(d), "views": c} for d, c in daily],
    }
