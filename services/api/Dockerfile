FROM python:3.12-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    CARGO_HOME=/opt/cargo \
    RUSTUP_HOME=/opt/rustup \
    PATH="/opt/cargo/bin:/root/.local/bin:${PATH}"

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    ca-certificates \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain stable
RUN pip install --no-cache-dir uv maturin

WORKDIR /build
COPY crates/finmentor-core ./crates/finmentor-core
RUN maturin build --release --manifest-path crates/finmentor-core/Cargo.toml --out /wheels

COPY services/api/pyproject.toml services/api/uv.lock ./services/api/
WORKDIR /build/services/api
RUN uv export --frozen --no-dev --no-emit-project --output-file /tmp/requirements.txt \
    && grep -v "finmentor-core" /tmp/requirements.txt > /tmp/requirements-runtime.txt

FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_ROOT_USER_ACTION=ignore \
    PORT=8000

RUN addgroup --system app && adduser --system --ingroup app app

COPY --from=builder /wheels /tmp/wheels
COPY --from=builder /tmp/requirements-runtime.txt /tmp/requirements-runtime.txt

RUN pip install --no-cache-dir -r /tmp/requirements-runtime.txt \
    && pip install --no-cache-dir /tmp/wheels/*.whl \
    && rm -rf /tmp/wheels /tmp/requirements-runtime.txt

WORKDIR /app
COPY database/migrations ./database/migrations
COPY services/api/alembic.ini ./services/api/alembic.ini
COPY services/api/app ./services/api/app

RUN chown -R app:app /app
USER app

WORKDIR /app/services/api
EXPOSE 8000

CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips \"${FORWARDED_ALLOW_IPS:-127.0.0.1}\""]
