import os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.config import settings

@pytest.fixture
def client():
    return TestClient(app)

@pytest.fixture
def auth_headers():
    return {"X-NLP-Service-Key": settings.NLP_SERVICE_KEY}

@pytest.fixture
def samples_dir():
    return os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "samples"))

