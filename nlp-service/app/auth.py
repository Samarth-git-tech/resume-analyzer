import secrets
from fastapi import Header, HTTPException, status
from app.config import settings

def verify_nlp_key(x_nlp_service_key: str = Header(None, alias="X-NLP-Service-Key")):
    """
    Enforces secret key authentication on protected NLP microservice routes.
    Compares keys using constant-time comparison (secrets.compare_digest).
    """
    if not x_nlp_service_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Missing X-NLP-Service-Key header",
        )

    is_valid = secrets.compare_digest(
        x_nlp_service_key.strip().encode("utf-8"),
        settings.NLP_SERVICE_KEY.encode("utf-8"),
    )

    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Invalid X-NLP-Service-Key",
        )
    return True

