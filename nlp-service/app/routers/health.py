from fastapi import APIRouter

router = APIRouter(tags=["Health"])

@router.get("/health")
def health_check():
    """Liveness check for NLP microservice (public endpoint)."""
    return {
        "status": "ok",
        "service": "nlp-service",
        "version": "1.0.0",
        "model_loaded": True
    }

