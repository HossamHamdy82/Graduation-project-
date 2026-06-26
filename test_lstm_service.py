"""
test_lstm_service.py
────────────────────
Quick end-to-end test of the SignBridge LSTM service running on localhost:8001.

Usage (run from signbridge-ml/ with the conda env active):
    python test_lstm_service.py

The LSTM service must already be running:
    cd signbridge-ml/lstm_model
    python app.py
"""

import os
import glob
import sys

try:
    import requests
except ImportError:
    print("ERROR: 'requests' library not found. Install it: pip install requests")
    sys.exit(1)

BASE_URL = "http://localhost:8001"
DATASET_PATH = os.path.join(os.path.dirname(__file__), "grad_Arabic_dataset")


def test_health():
    print("\n── Test 1: Health Check ─────────────────────────────────")
    try:
        r = requests.get(f"{BASE_URL}/health", timeout=5)
        data = r.json()
        print(f"  Status       : {data.get('status')}")
        print(f"  Model loaded : {data.get('model_loaded')}")
        print(f"  Actions count: {data.get('actions_count')}")
        print(f"  Sample words : {data.get('actions_sample')}")
        assert data.get("model_loaded") is True, "Model is NOT loaded — copy action_lstm.h5 into lstm_model/"
        assert data.get("actions_count", 0) > 0, "actions_map.json is empty"
        print("  ✅ PASSED")
        return True
    except requests.exceptions.ConnectionError:
        print("  ❌ Cannot connect. Is 'python app.py' running in signbridge-ml/lstm_model/ ?")
        return False
    except AssertionError as e:
        print(f"  ❌ FAILED: {e}")
        return False


def test_prediction():
    print("\n── Test 2: Sign Prediction ───────────────────────────────")
    # Find any mp4 in the dataset
    videos = glob.glob(os.path.join(DATASET_PATH, "*.mp4"))
    if not videos:
        print(f"  ⚠️  No .mp4 files found in {DATASET_PATH} — skipping prediction test")
        return True

    video_path = videos[0]
    label = os.path.splitext(os.path.basename(video_path))[0]
    print(f"  Sending video : {os.path.basename(video_path)}")
    print(f"  Expected label: '{label}'")

    try:
        with open(video_path, "rb") as f:
            r = requests.post(
                f"{BASE_URL}/video-to-sign",
                files={"file": (os.path.basename(video_path), f, "video/mp4")},
                timeout=60,
            )
        data = r.json()
        pred = data.get("pred", "")
        confidence = data.get("confidence", 0.0)
        print(f"  Prediction    : '{pred}'")
        print(f"  Confidence    : {confidence:.1%}")

        if "Error" in pred:
            print(f"  ❌ Service returned an error: {pred}")
            return False
        elif pred == "(Unclear Sign)":
            print("  ⚠️  Low confidence — model predicted below threshold (this is expected if model is undertrained)")
            hint = data.get("hint", "")
            if hint:
                print(f"     Hint: {hint}")
            return True
        else:
            match = "✅" if pred == label else "⚠️ "
            print(f"  {match} Match: {'YES' if pred == label else 'NO — but server is responding correctly'}")
            return True

    except Exception as e:
        print(f"  ❌ Exception: {e}")
        return False


if __name__ == "__main__":
    print("SignBridge LSTM Service — End-to-End Test")
    print("=" * 50)

    h = test_health()
    if not h:
        print("\nStopping — fix the health check first.")
        sys.exit(1)

    p = test_prediction()

    print("\n" + "=" * 50)
    if h and p:
        print("All tests passed ✅")
    else:
        print("Some tests failed ❌ — see output above for details.")
        sys.exit(1)
