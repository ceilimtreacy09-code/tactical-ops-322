"""IRON CORPS backend API integration tests.

Covers: quote, auth, onboarding, workouts, nutrition, discipline, missions,
commander (Claude Sonnet 4.5 via emergentintegrations), analytics, and
rank promotion logic.
"""
import os
import pytest
import requests

from tests.conftest import BASE_URL  # noqa

TOKEN = "test_session_token_abc123"
H = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}


# --------------- PUBLIC ENDPOINTS ---------------
class TestPublic:
    def test_quote_today_public_no_auth(self):
        r = requests.get(f"{BASE_URL}/api/quote/today", timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "quote" in data and isinstance(data["quote"], str) and len(data["quote"]) > 0


# --------------- AUTH ---------------
class TestAuth:
    def test_me_no_token_401(self):
        r = requests.get(f"{BASE_URL}/api/auth/me", timeout=15)
        assert r.status_code == 401

    def test_me_invalid_token_401(self):
        r = requests.get(f"{BASE_URL}/api/auth/me",
                         headers={"Authorization": "Bearer nope"}, timeout=15)
        assert r.status_code == 401

    def test_me_valid_token_200(self):
        r = requests.get(f"{BASE_URL}/api/auth/me", headers=H, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["user_id"] == "user_test_operator01"
        assert data["email"] == "operator01@ironcorps.test"


# --------------- ONBOARDING ---------------
class TestOnboarding:
    def test_onboard_sets_fields_and_flips_onboarded(self):
        payload = {
            "codename": "GHOST-1",
            "age": 30,
            "height_cm": 180.0,
            "weight_kg": 80.0,
            "fitness_level": "soldier",
            "goal": "combat_conditioning",
            "doctrine": "RECON",
            "commander": "STRATEGIST",
        }
        r = requests.post(f"{BASE_URL}/api/operator/onboard",
                          json=payload, headers=H, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["onboarded"] is True
        assert data["codename"] == "GHOST-1"
        assert data["doctrine"] == "RECON"
        assert data["commander"] == "STRATEGIST"
        assert data["fitness_level"] == "soldier"
        assert data["goal"] == "combat_conditioning"
        # Verify persistence via GET /auth/me
        me = requests.get(f"{BASE_URL}/api/auth/me", headers=H, timeout=15).json()
        assert me["onboarded"] is True
        assert me["doctrine"] == "RECON"
        assert me["commander"] == "STRATEGIST"


# --------------- WORKOUTS ---------------
class TestWorkouts:
    def test_catalog_returns_4_templates(self):
        r = requests.get(f"{BASE_URL}/api/workouts/catalog", headers=H, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list) and len(data) == 4
        cats = {w["category"] for w in data}
        assert cats == {"Beginner Recruit", "Infantry", "Special Forces", "Black Ops"}

    @pytest.mark.parametrize("category,xp", [
        ("Beginner Recruit", 100),
        ("Infantry", 200),
        ("Special Forces", 350),
        ("Black Ops", 500),
    ])
    def test_log_workout_xp_by_category(self, category, xp):
        payload = {"workout_name": f"TEST_{category}", "category": category,
                   "duration_min": 30, "exercises": [], "calories_burned": 100}
        r = requests.post(f"{BASE_URL}/api/workouts/log",
                          json=payload, headers=H, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["xp_earned"] == xp
        assert "new_xp" in d and "new_rank" in d and "promoted" in d

    def test_user_xp_updated_after_workouts(self):
        me = requests.get(f"{BASE_URL}/api/auth/me", headers=H, timeout=15).json()
        # 4 workouts logged in parametrize above: 100+200+350+500 = 1150
        assert me["xp"] >= 1150
        assert me["streak"] >= 1
        assert me["readiness"] > 50


# --------------- NUTRITION ---------------
class TestNutrition:
    def test_log_meal_and_today_totals(self):
        meal = {"name": "TEST_chicken_rice", "meal_type": "lunch",
                "calories": 650, "protein": 50.0, "carbs": 70.0, "fats": 15.0}
        r = requests.post(f"{BASE_URL}/api/nutrition/meal",
                          json=meal, headers=H, timeout=15)
        assert r.status_code == 200, r.text

        t = requests.get(f"{BASE_URL}/api/nutrition/today", headers=H, timeout=15)
        assert t.status_code == 200
        d = t.json()
        assert "meals" in d and "totals" in d and "targets" in d
        assert any(m["name"] == "TEST_chicken_rice" for m in d["meals"])
        assert d["totals"]["calories"] >= 650
        assert d["totals"]["protein"] >= 50.0
        for k in ("calories", "protein", "carbs", "fats", "hydration_ml"):
            assert k in d["targets"]

    def test_hydration_reflected_in_totals(self):
        r = requests.post(f"{BASE_URL}/api/nutrition/hydration",
                          json={"ml": 750}, headers=H, timeout=15)
        assert r.status_code == 200
        t = requests.get(f"{BASE_URL}/api/nutrition/today", headers=H, timeout=15).json()
        assert t["totals"]["hydration_ml"] >= 750


# --------------- DISCIPLINE ---------------
class TestDiscipline:
    def test_today_returns_8_non_negotiables(self):
        r = requests.get(f"{BASE_URL}/api/discipline/today", headers=H, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert len(d["items"]) == 8
        assert all(it["completed"] is False for it in d["items"])
        assert d["compliance"] == 0

    def test_check_toggles_habit_and_compliance(self):
        r = requests.post(f"{BASE_URL}/api/discipline/check",
                          json={"habit_key": "cold_shower", "completed": True},
                          headers=H, timeout=15)
        assert r.status_code == 200
        d = r.json()
        # compliance is int(1/8*100)=12
        assert d["compliance"] >= 12
        # bonus_xp first time should be 15
        assert d["bonus_xp"] in (0, 15)

        today = requests.get(f"{BASE_URL}/api/discipline/today", headers=H, timeout=15).json()
        cold = next(i for i in today["items"] if i["key"] == "cold_shower")
        assert cold["completed"] is True

    def test_week_returns_7_days(self):
        r = requests.get(f"{BASE_URL}/api/discipline/week", headers=H, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert len(d["days"]) == 7
        assert all("compliance" in day and "date" in day and "label" in day
                   for day in d["days"])


# --------------- MISSIONS ---------------
class TestMissions:
    def test_today_returns_mission_struct(self):
        r = requests.get(f"{BASE_URL}/api/missions/today", headers=H, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ("primary", "secondary", "bonus", "consequence"):
            assert k in d and isinstance(d[k], str) and len(d[k]) > 0

    def test_today_is_deterministic(self):
        a = requests.get(f"{BASE_URL}/api/missions/today", headers=H, timeout=15).json()
        b = requests.get(f"{BASE_URL}/api/missions/today", headers=H, timeout=15).json()
        for k in ("primary", "secondary", "bonus", "consequence"):
            assert a[k] == b[k]

    def test_complete_primary_awards_xp(self):
        before = requests.get(f"{BASE_URL}/api/auth/me", headers=H, timeout=15).json()["xp"]
        r = requests.post(f"{BASE_URL}/api/missions/complete/primary",
                          headers=H, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["xp_earned"] == 150
        assert d["new_xp"] == before + 150

    def test_complete_secondary_and_bonus(self):
        s = requests.post(f"{BASE_URL}/api/missions/complete/secondary",
                          headers=H, timeout=15).json()
        assert s["xp_earned"] == 75
        b = requests.post(f"{BASE_URL}/api/missions/complete/bonus",
                          headers=H, timeout=15).json()
        assert b["xp_earned"] == 100


# --------------- COMMANDER (Claude Sonnet 4.5) ---------------
class TestCommander:
    def test_commander_chat_returns_nonempty_reply(self):
        r = requests.post(f"{BASE_URL}/api/commander/chat",
                          json={"message": "Report status, commander."},
                          headers=H, timeout=90)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "reply" in d and isinstance(d["reply"], str)
        assert len(d["reply"].strip()) > 5, "reply too short / empty"
        # persona reflects user.commander set during onboarding (STRATEGIST)
        assert d["persona"] == "STRATEGIST"

    def test_commander_history_persisted(self):
        r = requests.get(f"{BASE_URL}/api/commander/history",
                         headers=H, timeout=15)
        assert r.status_code == 200
        msgs = r.json()
        assert isinstance(msgs, list) and len(msgs) >= 2
        roles = {m["role"] for m in msgs}
        assert "user" in roles and "commander" in roles


# --------------- ANALYTICS ---------------
class TestAnalytics:
    def test_summary_fields(self):
        r = requests.get(f"{BASE_URL}/api/analytics/summary", headers=H, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ("rank", "xp", "rank_progress", "weekly_workouts",
                  "weekly_compliance", "avg_compliance",
                  "discipline_score", "readiness", "streak",
                  "promotion_eligible"):
            assert k in d, f"missing {k}"
        assert isinstance(d["weekly_compliance"], list) and len(d["weekly_compliance"]) == 7
        assert all(isinstance(x, int) for x in d["weekly_compliance"])
        assert isinstance(d["promotion_eligible"], bool)


# --------------- RANK PROMOTION ---------------
class TestRankPromotion:
    def test_push_xp_past_500_promotes_to_corporal(self):
        # Log enough Black Ops workouts to be > 500 if not already
        me = requests.get(f"{BASE_URL}/api/auth/me", headers=H, timeout=15).json()
        if me["xp"] < 500:
            payload = {"workout_name": "TEST_promo", "category": "Black Ops",
                       "duration_min": 75, "exercises": [], "calories_burned": 600}
            requests.post(f"{BASE_URL}/api/workouts/log",
                          json=payload, headers=H, timeout=15)
        me2 = requests.get(f"{BASE_URL}/api/auth/me", headers=H, timeout=15).json()
        assert me2["xp"] >= 500
        assert me2["rank"] == "CORPORAL", f"expected CORPORAL got {me2['rank']} (xp={me2['xp']})"
