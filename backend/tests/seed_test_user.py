"""Seed test user + session in MongoDB for IRON CORPS backend testing."""
import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timezone, timedelta
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).resolve().parent.parent / '.env')

MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']

TEST_USER_ID = "user_test_operator01"
TEST_EMAIL = "operator01@ironcorps.test"
TEST_TOKEN = "test_session_token_abc123"


async def seed():
    client = AsyncIOMotorClient(MONGO_URL)
    db = client[DB_NAME]

    # Wipe any test data for clean run
    await db.users.delete_one({"email": TEST_EMAIL})
    await db.user_sessions.delete_many({"session_token": TEST_TOKEN})
    await db.workout_logs.delete_many({"user_id": TEST_USER_ID})
    await db.meal_logs.delete_many({"user_id": TEST_USER_ID})
    await db.hydration_logs.delete_many({"user_id": TEST_USER_ID})
    await db.habit_checks.delete_many({"user_id": TEST_USER_ID})
    await db.daily_missions.delete_many({"user_id": TEST_USER_ID})
    await db.chat_messages.delete_many({"user_id": TEST_USER_ID})

    await db.users.insert_one({
        "user_id": TEST_USER_ID,
        "email": TEST_EMAIL,
        "name": "Test Operator",
        "rank": "PRIVATE",
        "xp": 0,
        "discipline_score": 50,
        "readiness": 50,
        "streak": 0,
        "onboarded": False,
        "strictness": "Soldier",
        "created_at": datetime.now(timezone.utc),
    })
    await db.user_sessions.insert_one({
        "session_token": TEST_TOKEN,
        "user_id": TEST_USER_ID,
        "created_at": datetime.now(timezone.utc),
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
    })
    print("Seeded test operator.")
    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
