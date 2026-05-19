import os
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent.parent / 'frontend' / '.env')
load_dotenv(Path(__file__).resolve().parent.parent / '.env')

BASE_URL = (
    os.environ.get('EXPO_BACKEND_URL')
    or os.environ.get('EXPO_PUBLIC_BACKEND_URL')
    or 'https://tactical-ops-322.preview.emergentagent.com'
).rstrip('/')
TEST_TOKEN = "test_session_token_abc123"


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def auth_headers():
    return {"Authorization": f"Bearer {TEST_TOKEN}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session", autouse=True)
def seed_db():
    """Seed the test user before tests run."""
    import asyncio
    from tests.seed_test_user import seed
    asyncio.run(seed())
    yield
