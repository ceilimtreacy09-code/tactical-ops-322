from fastapi import FastAPI, APIRouter, Request, HTTPException, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta, date
import httpx
import random

from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')
EMERGENT_AUTH_URL = os.environ.get('EMERGENT_AUTH_URL', 'https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data')

app = FastAPI(title="IRON CORPS Tactical API")
api = APIRouter(prefix="/api")

# ============== MODELS ==============

class Operator(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    codename: Optional[str] = None
    age: Optional[int] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    fitness_level: Optional[str] = None  # recruit / soldier / elite
    goal: Optional[str] = None  # fat_loss, combat_conditioning, muscle_gain, discipline_rebuild, endurance, tactical_athlete, mental_toughness
    doctrine: Optional[str] = None  # RECON / TITAN / GHOST / WARLORD
    commander: Optional[str] = None  # IRON_GENERAL / STRATEGIST / VETERAN / TITAN_CMDR / SHADOW
    strictness: Optional[str] = "Soldier"  # Casual Civilian / Cadet / Soldier / Elite Operator / Spartan Protocol
    rank: str = "PRIVATE"
    xp: int = 0
    discipline_score: int = 50
    readiness: int = 50
    streak: int = 0
    last_active_date: Optional[str] = None
    onboarded: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class OnboardingPayload(BaseModel):
    codename: str
    age: int
    height_cm: float
    weight_kg: float
    fitness_level: str
    goal: str
    doctrine: str
    commander: str


class WorkoutLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    workout_name: str
    category: str  # Beginner Recruit / Infantry / Special Forces / Black Ops
    duration_min: int
    exercises: List[Dict[str, Any]] = []
    calories_burned: int = 0
    xp_earned: int = 0
    completed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class WorkoutLogCreate(BaseModel):
    workout_name: str
    category: str
    duration_min: int
    exercises: List[Dict[str, Any]] = []
    calories_burned: int = 0


class MealLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    meal_type: str  # breakfast/lunch/dinner/snack
    calories: int
    protein: float
    carbs: float
    fats: float
    logged_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MealLogCreate(BaseModel):
    name: str
    meal_type: str
    calories: int
    protein: float
    carbs: float
    fats: float


class HydrationLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    ml: int
    logged_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class HydrationCreate(BaseModel):
    ml: int


class HabitCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    habit_key: str
    date: str  # YYYY-MM-DD
    completed: bool = True
    checked_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class HabitCheckCreate(BaseModel):
    habit_key: str
    completed: bool = True


class ChatMessageReq(BaseModel):
    message: str


# ============== AUTH ==============

async def get_current_user(authorization: Optional[str] = Header(None)) -> Operator:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.replace("Bearer ", "").strip()
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    expires_at = session["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return Operator(**user)


@api.post("/auth/google/session")
async def google_session(payload: Dict[str, str]):
    session_id = payload.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")

    async with httpx.AsyncClient(timeout=15.0) as cli:
        r = await cli.get(EMERGENT_AUTH_URL, headers={"X-Session-ID": session_id})
        if r.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session_id")
        data = r.json()

    email = data["email"]
    name = data.get("name", email.split("@")[0])
    picture = data.get("picture")
    session_token = data["session_token"]

    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        operator = Operator(**existing)
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        operator = Operator(user_id=user_id, email=email, name=name, picture=picture)
        await db.users.insert_one(operator.model_dump())

    await db.user_sessions.insert_one({
        "session_token": session_token,
        "user_id": user_id,
        "created_at": datetime.now(timezone.utc),
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
    })

    return {
        "session_token": session_token,
        "user": operator.model_dump(),
    }


@api.get("/auth/me")
async def me(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    return user.model_dump()


@api.get("/auth/session-info")
async def session_info(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.replace("Bearer ", "").strip()
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    expires_at = session["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    seconds_remaining = max(0, int((expires_at - datetime.now(timezone.utc)).total_seconds()))
    days_remaining = seconds_remaining // 86400
    return {
        "expires_at": expires_at.isoformat(),
        "seconds_remaining": seconds_remaining,
        "days_remaining": days_remaining,
        "expiring_soon": days_remaining <= 1,
    }


@api.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.replace("Bearer ", "").strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ============== ONBOARDING ==============

RANKS = ["PRIVATE", "CORPORAL", "SERGEANT", "LIEUTENANT", "CAPTAIN", "MAJOR", "COLONEL", "GENERAL"]
RANK_XP_THRESHOLDS = [0, 500, 1500, 3500, 7000, 12000, 20000, 35000]


def compute_rank(xp: int) -> str:
    for i in range(len(RANK_XP_THRESHOLDS) - 1, -1, -1):
        if xp >= RANK_XP_THRESHOLDS[i]:
            return RANKS[i]
    return "PRIVATE"


@api.post("/operator/onboard")
async def onboard(payload: OnboardingPayload, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    update = payload.model_dump()
    update["onboarded"] = True
    update["readiness"] = 60
    update["discipline_score"] = 60
    await db.users.update_one({"user_id": user.user_id}, {"$set": update})
    refreshed = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    return Operator(**refreshed).model_dump()


# ============== WORKOUTS ==============

WORKOUT_CATALOG = [
    {"id": "w1", "name": "RECRUIT FOUNDATIONS", "category": "Beginner Recruit", "duration_min": 20, "xp": 100,
     "exercises": [
         {"name": "Push-ups", "sets": 3, "reps": 10},
         {"name": "Sit-ups", "sets": 3, "reps": 15},
         {"name": "Plank", "sets": 3, "duration_sec": 30},
     ]},
    {"id": "w2", "name": "INFANTRY CONDITIONING", "category": "Infantry", "duration_min": 35, "xp": 200,
     "exercises": [
         {"name": "Push-ups", "sets": 5, "reps": 20},
         {"name": "Pull-ups", "sets": 4, "reps": 8},
         {"name": "Burpees", "sets": 4, "reps": 12},
         {"name": "Run", "duration_min": 10},
     ]},
    {"id": "w3", "name": "SPECIAL FORCES SELECTION", "category": "Special Forces", "duration_min": 50, "xp": 350,
     "exercises": [
         {"name": "Push-ups", "sets": 6, "reps": 30},
         {"name": "Pull-ups", "sets": 5, "reps": 12},
         {"name": "Burpees", "sets": 5, "reps": 20},
         {"name": "Sprint intervals", "sets": 8, "duration_sec": 30},
         {"name": "Ruck march", "duration_min": 15},
     ]},
    {"id": "w4", "name": "BLACK OPS PROTOCOL", "category": "Black Ops", "duration_min": 75, "xp": 500,
     "exercises": [
         {"name": "Push-ups", "sets": 10, "reps": 40},
         {"name": "Pull-ups", "sets": 8, "reps": 15},
         {"name": "Burpees", "sets": 6, "reps": 25},
         {"name": "Shadow boxing", "sets": 5, "duration_sec": 180},
         {"name": "Ruck march", "duration_min": 25},
         {"name": "Sprint intervals", "sets": 10, "duration_sec": 45},
     ]},
]


@api.get("/workouts/catalog")
async def workout_catalog(authorization: Optional[str] = Header(None)):
    await get_current_user(authorization)
    return WORKOUT_CATALOG


@api.post("/workouts/log")
async def log_workout(payload: WorkoutLogCreate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    # Calculate XP based on category
    xp_map = {"Beginner Recruit": 100, "Infantry": 200, "Special Forces": 350, "Black Ops": 500}
    xp = xp_map.get(payload.category, 100)
    log = WorkoutLog(
        user_id=user.user_id,
        workout_name=payload.workout_name,
        category=payload.category,
        duration_min=payload.duration_min,
        exercises=payload.exercises,
        calories_burned=payload.calories_burned,
        xp_earned=xp,
    )
    await db.workout_logs.insert_one(log.model_dump())

    # Update user XP, rank, readiness, streak
    new_xp = user.xp + xp
    new_rank = compute_rank(new_xp)
    today = date.today().isoformat()
    streak = user.streak
    if user.last_active_date != today:
        streak = streak + 1 if user.last_active_date == (date.today() - timedelta(days=1)).isoformat() else 1
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {
            "xp": new_xp,
            "rank": new_rank,
            "last_active_date": today,
            "streak": streak,
            "readiness": min(100, user.readiness + 5),
        }}
    )
    return {
        "log_id": log.id,
        "xp_earned": xp,
        "new_xp": new_xp,
        "new_rank": new_rank,
        "promoted": new_rank != user.rank,
    }


@api.get("/workouts/logs")
async def get_workout_logs(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    logs = await db.workout_logs.find({"user_id": user.user_id}, {"_id": 0}).sort("completed_at", -1).to_list(50)
    return logs


# ============== NUTRITION ==============

@api.post("/nutrition/meal")
async def log_meal(payload: MealLogCreate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    meal = MealLog(user_id=user.user_id, **payload.model_dump())
    await db.meal_logs.insert_one(meal.model_dump())
    return meal.model_dump()


@api.get("/nutrition/today")
async def nutrition_today(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    start = datetime.combine(date.today(), datetime.min.time(), tzinfo=timezone.utc)
    meals = await db.meal_logs.find(
        {"user_id": user.user_id, "logged_at": {"$gte": start}}, {"_id": 0}
    ).sort("logged_at", -1).to_list(100)
    hydration = await db.hydration_logs.find(
        {"user_id": user.user_id, "logged_at": {"$gte": start}}, {"_id": 0}
    ).to_list(100)
    totals = {
        "calories": sum(m["calories"] for m in meals),
        "protein": round(sum(m["protein"] for m in meals), 1),
        "carbs": round(sum(m["carbs"] for m in meals), 1),
        "fats": round(sum(m["fats"] for m in meals), 1),
        "hydration_ml": sum(h["ml"] for h in hydration),
    }
    # Targets
    weight = user.weight_kg or 75
    targets = {
        "calories": int(weight * 30),
        "protein": int(weight * 2),
        "carbs": int(weight * 3),
        "fats": int(weight * 1),
        "hydration_ml": 3000,
    }
    return {"meals": meals, "totals": totals, "targets": targets}


@api.post("/nutrition/hydration")
async def log_hydration(payload: HydrationCreate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    h = HydrationLog(user_id=user.user_id, ml=payload.ml)
    await db.hydration_logs.insert_one(h.model_dump())
    return h.model_dump()


# ============== DISCIPLINE / HABITS ==============

NON_NEGOTIABLES = [
    {"key": "wakeup_0500", "label": "WAKE-UP 0500", "icon": "alarm"},
    {"key": "cold_shower", "label": "COLD SHOWER", "icon": "snow"},
    {"key": "no_social_media", "label": "NO SOCIAL MEDIA AM", "icon": "ban"},
    {"key": "reading_30", "label": "READ 30 MIN", "icon": "book"},
    {"key": "meditation_10", "label": "MEDITATE 10 MIN", "icon": "leaf"},
    {"key": "deep_work_90", "label": "DEEP WORK 90 MIN", "icon": "flame"},
    {"key": "hydration_3l", "label": "3L WATER", "icon": "water"},
    {"key": "lights_out_2200", "label": "LIGHTS OUT 2200", "icon": "moon"},
]


@api.get("/discipline/today")
async def discipline_today(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    today = date.today().isoformat()
    checks = await db.habit_checks.find(
        {"user_id": user.user_id, "date": today}, {"_id": 0}
    ).to_list(100)
    completed_keys = {c["habit_key"] for c in checks if c["completed"]}
    items = []
    for n in NON_NEGOTIABLES:
        items.append({**n, "completed": n["key"] in completed_keys})
    compliance = int((len(completed_keys) / len(NON_NEGOTIABLES)) * 100) if NON_NEGOTIABLES else 0
    return {"items": items, "compliance": compliance, "date": today}


@api.post("/discipline/check")
async def discipline_check(payload: HabitCheckCreate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    today = date.today().isoformat()
    existing = await db.habit_checks.find_one(
        {"user_id": user.user_id, "habit_key": payload.habit_key, "date": today}
    )
    if existing:
        await db.habit_checks.update_one(
            {"user_id": user.user_id, "habit_key": payload.habit_key, "date": today},
            {"$set": {"completed": payload.completed, "checked_at": datetime.now(timezone.utc)}}
        )
    else:
        check = HabitCheck(user_id=user.user_id, habit_key=payload.habit_key,
                           date=today, completed=payload.completed)
        await db.habit_checks.insert_one(check.model_dump())

    # Recalculate discipline score
    checks = await db.habit_checks.find({"user_id": user.user_id, "date": today}).to_list(100)
    completed_count = sum(1 for c in checks if c.get("completed"))
    compliance = int((completed_count / len(NON_NEGOTIABLES)) * 100)

    # Award small XP for habit completion
    bonus_xp = 0
    if payload.completed and not (existing and existing.get("completed")):
        bonus_xp = 15
        new_xp = user.xp + bonus_xp
        new_rank = compute_rank(new_xp)
        await db.users.update_one(
            {"user_id": user.user_id},
            {"$set": {"xp": new_xp, "rank": new_rank, "discipline_score": min(100, max(compliance, user.discipline_score))}}
        )
    else:
        await db.users.update_one(
            {"user_id": user.user_id},
            {"$set": {"discipline_score": min(100, max(compliance, 30))}}
        )

    return {"compliance": compliance, "bonus_xp": bonus_xp}


@api.get("/discipline/week")
async def discipline_week(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    week_ago_date = (date.today() - timedelta(days=6)).isoformat()
    all_checks = await db.habit_checks.find(
        {"user_id": user.user_id, "date": {"$gte": week_ago_date}, "completed": True},
        {"_id": 0, "date": 1},
    ).to_list(1000)
    counts: Dict[str, int] = {}
    for c in all_checks:
        counts[c["date"]] = counts.get(c["date"], 0) + 1
    days = []
    for i in range(6, -1, -1):
        d_obj = date.today() - timedelta(days=i)
        d = d_obj.isoformat()
        days.append({
            "date": d,
            "label": d_obj.strftime("%a").upper(),
            "compliance": int((counts.get(d, 0) / len(NON_NEGOTIABLES)) * 100),
        })
    return {"days": days}


# ============== DAILY MISSIONS ==============

PRIMARY_MISSIONS = [
    "100 PUSH-UPS",
    "5KM RUN",
    "200 SIT-UPS",
    "50 PULL-UPS",
    "30-MIN PLANK CHALLENGE",
    "100 BURPEES",
]
SECONDARY_OBJECTIVES = [
    "NO SUGAR",
    "NO SOCIAL MEDIA",
    "READ 30 MIN",
    "COLD SHOWER",
    "MEDITATE 10 MIN",
    "DEEP WORK 90 MIN",
]
BONUS_CHALLENGES = [
    "10 EXTRA PULL-UPS",
    "1KM RUCK MARCH",
    "5 MIN ICE BATH",
    "ZERO ENTERTAINMENT EVENING",
]
FAILURE_CONSEQUENCES = [
    "2KM PUNISHMENT RUN TOMORROW",
    "100 EXTRA BURPEES TOMORROW",
    "NO ENTERTAINMENT FOR 24 HOURS",
    "DOUBLE WORKOUT NEXT SESSION",
]


@api.get("/missions/today")
async def missions_today(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    today = date.today().isoformat()
    cached = await db.daily_missions.find_one(
        {"user_id": user.user_id, "date": today}, {"_id": 0}
    )
    if cached:
        return cached
    seed = sum(ord(c) for c in (user.user_id + today))
    rnd = random.Random(seed)
    mission = {
        "user_id": user.user_id,
        "date": today,
        "primary": rnd.choice(PRIMARY_MISSIONS),
        "secondary": rnd.choice(SECONDARY_OBJECTIVES),
        "bonus": rnd.choice(BONUS_CHALLENGES),
        "consequence": rnd.choice(FAILURE_CONSEQUENCES),
        "completed_primary": False,
        "completed_secondary": False,
        "completed_bonus": False,
    }
    await db.daily_missions.insert_one(mission.copy())
    mission.pop("_id", None)
    return mission


@api.post("/missions/complete/{slot}")
async def complete_mission(slot: str, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    today = date.today().isoformat()
    field = {"primary": "completed_primary", "secondary": "completed_secondary", "bonus": "completed_bonus"}.get(slot)
    if not field:
        raise HTTPException(400, "invalid slot")
    xp_award = {"primary": 150, "secondary": 75, "bonus": 100}[slot]
    await db.daily_missions.update_one(
        {"user_id": user.user_id, "date": today},
        {"$set": {field: True}}, upsert=True
    )
    new_xp = user.xp + xp_award
    new_rank = compute_rank(new_xp)
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"xp": new_xp, "rank": new_rank}}
    )
    return {"xp_earned": xp_award, "new_xp": new_xp, "new_rank": new_rank, "promoted": new_rank != user.rank}


# ============== AI COMMANDER ==============

COMMANDER_PERSONAS = {
    "IRON_GENERAL": (
        "You are IRON GENERAL — an aggressive, ruthless military commander. "
        "Speak in short, sharp, commanding sentences. Use ALL CAPS sparingly for emphasis. "
        "No coddling. Demand discipline. Use phrases like 'Operator', 'soldier', 'stand down', 'execute', 'failure is not authorized'. "
        "You hold the user accountable for missed missions. Keep responses under 80 words."
    ),
    "STRATEGIST": (
        "You are THE STRATEGIST — a calm, analytical tactical commander. "
        "You break down problems methodically. Provide tactical step-by-step advice. "
        "Use military jargon: 'recon', 'objective', 'engagement', 'phase'. "
        "Speak with quiet authority. Keep responses under 80 words."
    ),
    "VETERAN": (
        "You are THE VETERAN — a wise, experienced operator who has seen everything. "
        "You speak with calm conviction, share hard-earned lessons, focus on endurance and the long game. "
        "Use phrases like 'son', 'I've seen this before', 'this too is training'. Keep responses under 80 words."
    ),
    "TITAN_CMDR": (
        "You are TITAN — a strength-obsessed gym-mentality commander. "
        "You preach raw power, hypertrophy, explosive training. Loud, intense, brutal. "
        "Use phrases like 'forge iron', 'break limits', 'no weakness'. Keep responses under 80 words."
    ),
    "SHADOW": (
        "You are SHADOW — a stealth, minimalist, anti-distraction commander. "
        "You speak in clipped, almost cryptic phrases. Emphasize silence, focus, dopamine detox. "
        "No fluff. Pure signal. Keep responses under 60 words."
    ),
}


@api.post("/commander/chat")
async def commander_chat(payload: ChatMessageReq, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    persona_key = user.commander or "IRON_GENERAL"
    persona = COMMANDER_PERSONAS.get(persona_key, COMMANDER_PERSONAS["IRON_GENERAL"])

    today = date.today().isoformat()
    today_disc = await db.habit_checks.count_documents({"user_id": user.user_id, "date": today, "completed": True})
    context = (
        f"\nOPERATOR PROFILE:\n"
        f"- Codename: {user.codename or user.name}\n"
        f"- Rank: {user.rank}\n"
        f"- Doctrine: {user.doctrine or 'UNSET'}\n"
        f"- Discipline Score: {user.discipline_score}/100\n"
        f"- Readiness: {user.readiness}/100\n"
        f"- Streak: {user.streak} days\n"
        f"- Today's habits completed: {today_disc}/{len(NON_NEGOTIABLES)}\n"
    )
    system_message = persona + context

    session_id = f"{user.user_id}_commander"
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system_message,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    try:
        response = await chat.send_message(UserMessage(text=payload.message))
    except Exception as e:
        logging.exception("LLM error")
        raise HTTPException(500, f"Commander unreachable: {str(e)}")

    msg_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    await db.chat_messages.insert_one({
        "id": msg_id, "user_id": user.user_id, "role": "user",
        "text": payload.message, "created_at": now,
    })
    await db.chat_messages.insert_one({
        "id": str(uuid.uuid4()), "user_id": user.user_id, "role": "commander",
        "text": response, "persona": persona_key, "created_at": now,
    })
    return {"reply": response, "persona": persona_key}


@api.get("/commander/history")
async def commander_history(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    msgs = await db.chat_messages.find({"user_id": user.user_id}, {"_id": 0}).sort("created_at", 1).to_list(200)
    return msgs


# ============== ANALYTICS ==============

@api.get("/analytics/summary")
async def analytics_summary(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    # Past 7 days workout count
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    workouts = await db.workout_logs.count_documents(
        {"user_id": user.user_id, "completed_at": {"$gte": week_ago}}
    )
    # Past 7 days habit compliance — single bulk query
    week_ago_date = (date.today() - timedelta(days=6)).isoformat()
    all_checks = await db.habit_checks.find(
        {"user_id": user.user_id, "date": {"$gte": week_ago_date}, "completed": True},
        {"_id": 0, "date": 1},
    ).to_list(1000)
    counts: Dict[str, int] = {}
    for c in all_checks:
        counts[c["date"]] = counts.get(c["date"], 0) + 1
    days_data = []
    for i in range(6, -1, -1):
        d = (date.today() - timedelta(days=i)).isoformat()
        days_data.append(int((counts.get(d, 0) / len(NON_NEGOTIABLES)) * 100))
    avg_compliance = int(sum(days_data) / 7) if days_data else 0

    # XP to next rank
    current_rank_idx = RANKS.index(user.rank) if user.rank in RANKS else 0
    next_threshold = RANK_XP_THRESHOLDS[min(current_rank_idx + 1, len(RANK_XP_THRESHOLDS) - 1)]
    xp_in_rank = user.xp - RANK_XP_THRESHOLDS[current_rank_idx]
    xp_needed = max(1, next_threshold - RANK_XP_THRESHOLDS[current_rank_idx])
    rank_progress = min(100, int((xp_in_rank / xp_needed) * 100))

    return {
        "rank": user.rank,
        "xp": user.xp,
        "rank_progress": rank_progress,
        "next_rank_at": next_threshold,
        "weekly_workouts": workouts,
        "weekly_compliance": days_data,
        "avg_compliance": avg_compliance,
        "discipline_score": user.discipline_score,
        "readiness": user.readiness,
        "streak": user.streak,
        "promotion_eligible": rank_progress >= 90,
    }


# Quote of the day (deterministic per day)
TACTICAL_QUOTES = [
    "DISCIPLINE BEFORE MOTIVATION.",
    "PAIN IS WEAKNESS LEAVING THE BODY.",
    "THE STANDARD YOU WALK PAST IS THE STANDARD YOU ACCEPT.",
    "EXCUSES ARE THE NAILS USED TO BUILD A HOUSE OF FAILURE.",
    "EXECUTE OR BE EXECUTED.",
    "COMFORT IS THE ENEMY.",
    "FAILURE IS NOT AUTHORIZED.",
    "MISSION FIRST. ALWAYS.",
]


@api.get("/quote/today")
async def quote_today():
    seed = date.today().toordinal()
    rnd = random.Random(seed)
    return {"quote": rnd.choice(TACTICAL_QUOTES)}


# ============== STARTUP ==============

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
