FROM python:3.11-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    espeak-ng \
    libsndfile1 \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && python -m spacy download en_core_web_sm

# Download Oomni/mithi-v2-flash (~199 MB Apache 2.0) into /app/model at build time
RUN python -c "from huggingface_hub import snapshot_download; snapshot_download('Oomni/mithi-v2-flash', local_dir='/app/model')"

COPY server.py .

ENV MITHI_MODEL_DIR=/app/model
ENV MITHI_PRELOAD=true
ENV MITHI_DEVICE=auto

EXPOSE 8001

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8001/health || exit 1

CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
