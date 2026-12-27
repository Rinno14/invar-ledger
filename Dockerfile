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
    LOKY_MAX_CPU_COUNT=1 \
    PORT=7860

RUN useradd -m -u 1000 user
WORKDIR /app

COPY pyproject.toml README.md ./
COPY src ./src
COPY api ./api
COPY benchmarks ./benchmarks
COPY assets ./assets

RUN pip install --upgrade pip \
    && pip install --no-deps -e . \
    && pip install "pydantic>=2.7" "numpy>=1.26" "scipy>=1.13" "ortools>=9.10" "pillow>=10.0" "scikit-learn>=1.5" "fastapi>=0.111" "uvicorn>=0.30" "httpx>=0.27" \
    && chown -R user:user /app

USER user
EXPOSE 7860

CMD ["sh", "-c", "uvicorn api.main:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1"]
