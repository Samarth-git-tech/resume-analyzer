from fastapi import FastAPI
from app.config import settings
from app.routers import health, parse, analyze, classify

app = FastAPI(
    title="Resume Analyzer NLP Microservice",
    description="Internal text extraction, skill detection, and role analysis service.",
    version="1.0.0",
    docs_url=None if settings.ENV == "production" else "/docs",
    redoc_url=None if settings.ENV == "production" else "/redoc",
    openapi_url=None if settings.ENV == "production" else "/openapi.json",
)

# No CORS middleware added: strictly internal microservice

app.include_router(health.router)
app.include_router(parse.router)
app.include_router(analyze.router)
app.include_router(classify.router)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=settings.ENV != "production")

