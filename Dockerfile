# Hugging Face Spaces (Docker SDK, 16GB free tier) — InvarLedger FastAPI Backend
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    MALLOC_ARENA_MAX=2 \
    OMP_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    VECLIB_MAXIMUM_THREADS=1 \
    NUMEXPR_NUM_THREADS=1 \
    JOBLIB_START_METHOD=threading \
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

CMD ["sh", "-c", "uvicorn api.main:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1"]
