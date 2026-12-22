# Oomni/mithi-v2-flash TTS Microservice

Standalone FastAPI service exposing `GET /health` and `POST /synthesize` (24 kHz mono WAV) with the Apache 2.0 `Oomni/mithi-v2-flash` model kept warm in memory.

## Run with Docker Compose (recommended on VPS)

```bash
docker compose -f docker-compose.production.yml --profile mithi up -d --build
```

Then set in your `.env`:

```env
MITHI_TTS_URL=http://mithi-tts:8001
MITHI_TTS_API_KEY=your-optional-shared-secret
```

## Run Standalone

```bash
docker build -t mithi-tts ./services/mithi-tts
docker run --rm -p 8001:8001 -e MITHI_TTS_API_KEY=change-me mithi-tts
```

## Remote Hosting (for AI Studio preview or serverless GPU)

Deploy this folder to Cloud Run, RunPod, Modal, or a Hugging Face Space, then point `MITHI_TTS_URL` at its HTTPS endpoint (and set `MITHI_TTS_API_KEY` if you want Bearer auth). When `MITHI_TTS_URL` is unset or unreachable, Dashamarg automatically falls back to **Swara / Madhur Neural → Google TTS**.
