# Hugging Face Spaces (Docker SDK, 16GB free tier) — InvarLedger FastAPI Backend
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=7860

RUN useradd -m -u 1000 user
WORKDIR /app

COPY pyproject.toml README.md ./
COPY src ./src
COPY api ./api
COPY benchmarks ./benchmarks
COPY assets ./assets

RUN pip install --upgrade pip && pip install -e ".[api]" && chown -R user:user /app

USER user
EXPOSE 7860

CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "7860"]
