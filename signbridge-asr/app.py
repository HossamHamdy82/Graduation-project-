from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
import whisper
import tempfile
import os

app = FastAPI(title="SignBridge ASR (Whisper)")

# Allow local dev calls (NestJS/Frontend)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["POST"],
    allow_headers=["*"],
)

# Load whisper model once at startup
MODEL_NAME = os.getenv("WHISPER_MODEL", "tiny")  # tiny/base/small
model = whisper.load_model(MODEL_NAME)

@app.post("/asr")
async def asr(audio: UploadFile = File(...), language: str = Form(None)):
    # Save uploaded file temporarily
    suffix = os.path.splitext(audio.filename)[1] or ".wav"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await audio.read())
        tmp_path = tmp.name

    try:
        # Use specified language if provided, otherwise auto-detect
        transcribe_kwargs = {}
        if language:
            transcribe_kwargs['language'] = language
        
        result = model.transcribe(tmp_path, **transcribe_kwargs)
        return {"text": result.get("text", "").strip()}
    finally:
        os.remove(tmp_path)
