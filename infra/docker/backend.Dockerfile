# Backend Dockerfile
FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    APP_HOME=/app

WORKDIR $APP_HOME

# System deps for pypdf/python-docx/bcrypt
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential gcc libffi-dev \
 && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt /app/requirements.txt
RUN pip install -r /app/requirements.txt \
    && pip install "emergentintegrations==0.2.0" --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/

COPY backend /app/backend
RUN mkdir -p /app/backend/uploads

EXPOSE 8001
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8001/api/health').read()"

WORKDIR /app/backend
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]
