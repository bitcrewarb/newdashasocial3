"""
FastAPI HTTP microservice wrapping Oomni/mithi-v2-flash for persistent in-memory inference.
Exposes GET /health and POST /synthesize returning 24 kHz mono WAV audio.
"""

from __future__ import annotations

import io
import os
import secrets
import sys
import threading
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Response
from pydantic import BaseModel, Field

MODEL_DIR = Path(os.environ.get("MITHI_MODEL_DIR", "/app/model")).resolve()
API_KEY = os.environ.get("MITHI_TTS_API_KEY", "").strip()
DEFAULT_VOICE_HI = os.environ.get("MITHI_DEFAULT_VOICE_HI", "vaidehi").strip().lower()
DEFAULT_VOICE_EN = os.environ.get("MITHI_DEFAULT_VOICE_EN", "vaidehi").strip().lower()
DEVICE = os.environ.get("MITHI_DEVICE", "auto").strip().lower()
CPU_THREADS = int(os.environ.get("MITHI_CPU_THREADS", "0") or "0")

SUPPORTED_LANGS = {"hi", "en", "bn", "gu", "kn", "ml", "mr", "or", "pa", "ta", "te"}
KNOWN_VOICES = [
    "vaidehi",
    "charvi",
    "ahana",
    "malini",
    "jahnavi",
    "siddhant",
    "satvik",
    "anirban",
    "nakul",
    "vasant",
]

app = FastAPI(title="Mithi v2 Flash TTS Service", version="1.0.0")

_tts_lock = threading.Lock()
_tts_instance = None
_available_voices: list[str] = list(KNOWN_VOICES)


def _verify_auth(authorization: Optional[str] = Header(default=None)) -> None:
    if not API_KEY:
        return
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token.")
    provided = authorization[len("Bearer ") :].strip()
    if not secrets.compare_digest(provided, API_KEY):
        raise HTTPException(status_code=403, detail="Invalid Bearer token.")


def _load_model():
    global _tts_instance, _available_voices
    if _tts_instance is not None:
        return _tts_instance
    if not (MODEL_DIR / "run.py").exists():
        raise RuntimeError(f"run.py not found in MITHI_MODEL_DIR={MODEL_DIR}")

    if CPU_THREADS > 0:
        try:
            import torch

            torch.set_num_threads(CPU_THREADS)
        except Exception:
            pass

    model_dir_str = str(MODEL_DIR)
    if model_dir_str not in sys.path:
        sys.path.insert(0, model_dir_str)

    cwd_prev = os.getcwd()
    try:
        os.chdir(model_dir_str)
        from run import Mithi  # type: ignore[import-not-found]

        try:
            if DEVICE in {"cpu", "cuda"}:
                _tts_instance = Mithi(device=DEVICE)
            else:
                _tts_instance = Mithi()
        except TypeError:
            _tts_instance = Mithi()

        voices = getattr(_tts_instance, "voices", None)
        if voices:
            _available_voices = [str(v).lower() for v in voices]
    finally:
        os.chdir(cwd_prev)

    return _tts_instance


class SynthesizeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    lang: str = Field(default="hi")
    voice: Optional[str] = Field(default=None)


@app.on_event("startup")
def startup_warmup() -> None:
    if os.environ.get("MITHI_PRELOAD", "true").lower() != "false":
        try:
            with _tts_lock:
                _load_model()
        except Exception as exc:
            print(f"[mithi-tts] Startup preload deferred: {exc}", flush=True)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "model": "Oomni/mithi-v2-flash",
        "loaded": _tts_instance is not None,
        "modelDirExists": (MODEL_DIR / "run.py").exists(),
        "voices": _available_voices,
        "languages": sorted(SUPPORTED_LANGS),
        "authRequired": bool(API_KEY),
    }


@app.post("/synthesize", dependencies=[Depends(_verify_auth)])
def synthesize(req: SynthesizeRequest) -> Response:
    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text must not be empty.")

    lang = req.lang.strip().lower()
    if lang not in SUPPORTED_LANGS:
        raise HTTPException(status_code=400, detail=f"Unsupported language: {lang}")

    default_voice = DEFAULT_VOICE_HI if lang == "hi" else DEFAULT_VOICE_EN
    voice = (req.voice or default_voice).strip().lower()
    if voice not in _available_voices:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported voice '{voice}'. Available: {', '.join(_available_voices)}",
        )

    try:
        import numpy as np
        import soundfile as sf
    except ImportError as exc:
        raise HTTPException(status_code=500, detail=f"Missing audio dependency: {exc}") from exc

    with _tts_lock:
        try:
            tts = _load_model()
            audio = tts.synthesize(text, lang=lang, voice=voice)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Mithi synthesis failed: {exc}") from exc

    if audio is None:
        raise HTTPException(status_code=500, detail="Model returned empty audio.")

    buf = io.BytesIO()
    audio_arr = np.asarray(audio, dtype=np.float32)
    sample_rate = int(getattr(tts, "sample_rate", 24000) or 24000)
    sf.write(buf, audio_arr, sample_rate, format="WAV", subtype="PCM_16")
    wav_bytes = buf.getvalue()
    if len(wav_bytes) < 256:
        raise HTTPException(status_code=500, detail="Synthesized WAV output was unexpectedly small.")

    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={
            "X-Mithi-Voice": voice,
            "X-Mithi-Lang": lang,
            "X-Mithi-Sample-Rate": str(sample_rate),
        },
    )
