"""
Gamification — streaks, badges, and XP.
Keeps students coming back and motivated.
"""

from datetime import datetime, timedelta
from app.core.supabase_client import get_supabase

# XP rewards for different actions
XP_REWARDS = {
    "ask_question": 10,
    "complete_quiz": 25,
    "perfect_quiz": 50,
    "read_summary": 5,
    "daily_login": 15,
    "streak_bonus_7": 100,
    "streak_bonus_30": 500,
}

# Badge definitions
BADGES = {
    "first_question": {"name": "Curious Mind", "description": "Asked your first question", "threshold": 1, "metric": "questions_asked"},
    "ten_questions": {"name": "Knowledge Seeker", "description": "Asked 10 questions", "threshold": 10, "metric": "questions_asked"},
    "fifty_questions": {"name": "Scholar", "description": "Asked 50 questions", "threshold": 50, "metric": "questions_asked"},
    "first_quiz": {"name": "Quiz Starter", "description": "Completed your first quiz", "threshold": 1, "metric": "quizzes_completed"},
    "perfect_score": {"name": "Perfectionist", "description": "Got a perfect quiz score", "threshold": 1, "metric": "perfect_quizzes"},
    "week_streak": {"name": "Consistent", "description": "7-day study streak", "threshold": 7, "metric": "streak"},
    "month_streak": {"name": "Dedicated", "description": "30-day study streak", "threshold": 30, "metric": "streak"},
    "hundred_xp": {"name": "Rising Star", "description": "Earned 100 XP", "threshold": 100, "metric": "xp"},
    "thousand_xp": {"name": "Powerhouse", "description": "Earned 1000 XP", "threshold": 1000, "metric": "xp"},
}


def award_xp(user_id: str, action: str) -> dict:
    """Award XP for an action and check for new badges."""
    db = get_supabase()
    xp = XP_REWARDS.get(action, 0)

    if xp == 0:
        return {"xp_awarded": 0, "new_badges": []}

    # get current gamification data
    resp = db.table("gamification_data").select("*").eq("user_id", user_id).execute()

    if resp.data:
        current = resp.data[0]
        new_xp = current["xp_points"] + xp
        new_questions = current.get("questions_asked", 0)
        new_quizzes = current.get("quizzes_completed", 0)
        new_perfect = current.get("perfect_quizzes", 0)

        # increment the relevant counter
        if action == "ask_question":
            new_questions += 1
        elif action in ("complete_quiz", "perfect_quiz"):
            new_quizzes += 1
            if action == "perfect_quiz":
                new_perfect += 1

        db.table("gamification_data").update({
            "xp_points": new_xp,
            "questions_asked": new_questions,
            "quizzes_completed": new_quizzes,
            "perfect_quizzes": new_perfect,
            "updated_at": datetime.utcnow().isoformat(),
        }).eq("user_id", user_id).execute()

        # check for new badges
        existing_badges = current.get("badges", [])
        new_badges = check_badges(user_id, {
            "xp": new_xp,
            "questions_asked": new_questions,
            "quizzes_completed": new_quizzes,
            "perfect_quizzes": new_perfect,
            "streak": current.get("study_streak", 0),
        }, existing_badges)

        if new_badges:
            db.table("gamification_data").update({
                "badges": existing_badges + new_badges,
            }).eq("user_id", user_id).execute()

        return {"xp_awarded": xp, "new_badges": new_badges, "total_xp": new_xp}
    else:
        # first interaction, create record
        db.table("gamification_data").insert({
            "user_id": user_id,
            "xp_points": xp,
            "study_streak": 1,
            "questions_asked": 1 if action == "ask_question" else 0,
            "quizzes_completed": 1 if action in ("complete_quiz", "perfect_quiz") else 0,
            "perfect_quizzes": 1 if action == "perfect_quiz" else 0,
            "badges": [],
            "last_active": datetime.utcnow().isoformat(),
        }).execute()

        return {"xp_awarded": xp, "new_badges": [], "total_xp": xp}


def check_badges(user_id: str, metrics: dict, existing: list[str]) -> list[str]:
    """Check if the user has earned any new badges."""
    new_badges = []
    for badge_id, badge in BADGES.items():
        if badge_id in existing:
            continue
        metric_value = metrics.get(badge["metric"], 0)
        if metric_value >= badge["threshold"]:
            new_badges.append(badge_id)
    return new_badges


def update_streak(user_id: str) -> int:
    """Update study streak. Returns the new streak count."""
    db = get_supabase()

    # ensure record exists before updating
    data = _ensure_gamification_record(user_id)
    if not data:
        return 1
    last_active = datetime.fromisoformat(data["last_active"]) if data.get("last_active") else None
    now = datetime.utcnow()

    if last_active:
        days_diff = (now.date() - last_active.date()).days
        if days_diff == 1:
            new_streak = data.get("study_streak", 0) + 1
        elif days_diff == 0:
            new_streak = data.get("study_streak", 1)
        else:
            new_streak = 1  # streak broken
    else:
        new_streak = 1

    db.table("gamification_data").update({
        "study_streak": new_streak,
        "last_active": now.isoformat(),
    }).eq("user_id", user_id).execute()

    # award streak bonuses
    if new_streak == 7:
        award_xp(user_id, "streak_bonus_7")
    elif new_streak == 30:
        award_xp(user_id, "streak_bonus_30")

    return new_streak


def _ensure_gamification_record(user_id: str) -> dict:
    """Ensure a gamification_data row exists for the user, creating one if needed."""
    db = get_supabase()
    resp = db.table("gamification_data").select("*").eq("user_id", user_id).execute()
    if resp.data:
        return resp.data[0]

    # create a fresh record
    db.table("gamification_data").insert({
        "user_id": user_id,
        "xp_points": 0,
        "study_streak": 0,
        "questions_asked": 0,
        "quizzes_completed": 0,
        "perfect_quizzes": 0,
        "badges": [],
        "last_active": datetime.utcnow().isoformat(),
    }).execute()

    resp = db.table("gamification_data").select("*").eq("user_id", user_id).execute()
    return resp.data[0] if resp.data else {}


def get_progress(user_id: str) -> dict:
    """Get full progress data for the dashboard.

    Uses query_logs as the source of truth for question counts and
    cost/token stats (gamification counters can drift), matching the
    approach in the reference progress.py.
    """
    db = get_supabase()

    # gamification data — ensure record exists
    gam = _ensure_gamification_record(user_id)

    # ── Source-of-truth: query_logs ─────────────────────────
    logs_resp = (
        db.table("query_logs")
        .select("created_at, tokens_used, tokens_saved, cost_usd, latency_ms")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(200)
        .execute()
    )

    logs = logs_resp.data or []
    total_questions = len(logs)
    total_tokens_saved = sum(l.get("tokens_saved", 0) or 0 for l in logs)
    total_cost_saved = sum(l.get("cost_usd", 0) or 0 for l in logs)
    avg_latency = (
        round(sum(l.get("latency_ms", 0) or 0 for l in logs) / total_questions, 1)
        if total_questions else 0
    )

    # sync gamification counter if it drifted
    gam_questions = gam.get("questions_asked", 0)
    if total_questions > 0 and gam_questions != total_questions:
        try:
            db.table("gamification_data").update({
                "questions_asked": total_questions,
            }).eq("user_id", user_id).execute()
        except Exception:
            pass  # non-critical

    # daily activity (group by date)
    daily_activity = []
    if logs:
        from collections import defaultdict
        by_date = defaultdict(int)
        for log in logs:
            date = log["created_at"][:10]
            by_date[date] += 1
        daily_activity = [{"date": d, "queries": c} for d, c in sorted(by_date.items())]

    # resolve badge names
    badge_ids = gam.get("badges", [])
    badges_detailed = []
    for bid in badge_ids:
        if bid in BADGES:
            badges_detailed.append({
                "id": bid,
                "name": BADGES[bid]["name"],
                "description": BADGES[bid]["description"],
            })

    return {
        "total_questions": total_questions,
        "correct_answers": gam.get("quizzes_completed", 0),
        "study_streak": gam.get("study_streak", 0),
        "xp_points": gam.get("xp_points", 0),
        "badges": badges_detailed,
        "daily_activity": daily_activity,
        "total_tokens_saved": total_tokens_saved,
        "total_cost_saved_usd": round(float(total_cost_saved), 4),
        "avg_latency_ms": avg_latency,
    }
