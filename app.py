import os
import json
import tempfile
import numpy as np
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import tensorflow as tf
from mediapipe_utils import process_video_to_sequence

app = FastAPI(title="SignBridge LSTM Model Service")

# Allow all origins for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

SEQUENCE_LENGTH = 30
FEATURES_COUNT = 258

# ── Load Actions Map ────────────────────────────────────────────────────────
map_path = os.path.join(os.path.dirname(__file__), "actions_map.json")
try:
    with open(map_path, "r", encoding="utf-8") as f:
        ACTIONS = json.load(f)
    print(f"Loaded {len(ACTIONS)} action classes from actions_map.json")
except FileNotFoundError:
    ACTIONS = []
    print("WARNING: actions_map.json not found. Run train.py first.")

# ── Load Full Trained Model (not just weights) ──────────────────────────────
# train.py uses model.save(), so we must use load_model() — NOT load_weights()
model = None
weights_path = os.path.join(os.path.dirname(__file__), "action_lstm.h5")
try:
    if os.path.exists(weights_path):
        model = tf.keras.models.load_model(weights_path)
        print(f"Model loaded successfully from {weights_path}")
        print(f"Model output shape: {model.output_shape}")
    else:
        print(f"WARNING: action_lstm.h5 not found at {weights_path}. Predictions will fail.")
        print("  → Make sure to copy action_lstm.h5 into this directory (signbridge-ml/lstm_model/).")
except Exception as e:
    print(f"ERROR loading model: {e}")
    model = None


# ── Health Check ────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    """Returns current status of the model service."""
    return {
        "status": "ok" if model is not None else "model_not_loaded",
        "model_loaded": model is not None,
        "actions_count": len(ACTIONS),
        "actions_sample": ACTIONS[:5] if ACTIONS else [],
        "sequence_length": SEQUENCE_LENGTH,
        "features_count": FEATURES_COUNT,
    }


# ── Prediction Endpoint ─────────────────────────────────────────────────────
@app.post("/video-to-sign")
async def api_video_to_sign(file: UploadFile = File(...)):
    """
    Accepts an uploaded video clip (max ~3s), runs it through MediaPipe
    frame-by-frame, and returns the LSTM prediction for the Arabic sign shown.
    """
    if model is None:
        return {"pred": "Model Not Loaded", "confidence": 0.0,
                "error": "action_lstm.h5 was not found. Copy it into signbridge-ml/lstm_model/"}

    if len(ACTIONS) == 0:
        return {"pred": "Model Not Trained", "confidence": 0.0,
                "error": "actions_map.json is empty. Run train.py first."}

    # Write the upload to a temp file so OpenCV can read it
    # Critical: OpenCV relies on the file extension to know which decoder to use.
    original_ext = os.path.splitext(file.filename or "")[1]
    suffix = original_ext if original_ext else ".webm"
    
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await file.read())
        path = tmp.name

    try:
        # 1. Extract 30-frame × 258-keypoint sequence via MediaPipe
        sequence = process_video_to_sequence(path, max_frames=SEQUENCE_LENGTH)

        # 2. Add batch dimension → shape (1, 30, 258)
        X = np.expand_dims(sequence, axis=0)

        # 3. LSTM Inference
        probs = model.predict(X, verbose=0)[0]

        # 4. Top prediction
        top_idx = int(np.argmax(probs))
        confidence = float(probs[top_idx])
        pred_label = ACTIONS[top_idx]

        os.remove(path)

        # 5. Confidence gate — lower threshold for live demo
        THRESHOLD = 0.2
        if confidence >= THRESHOLD:
            return {"pred": pred_label, "confidence": round(confidence, 4)}
        else:
            return {"pred": "(Unclear Sign)", "confidence": round(confidence, 4),
                    "hint": f"Best guess was '{pred_label}' at {confidence:.1%}"}

    except Exception as e:
        if os.path.exists(path):
            os.remove(path)
        return {"pred": f"Error: {str(e)}", "confidence": 0.0}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
