import cv2
from char_model.infer import predict_image
import tempfile, os

def collapse_repeats(chars):
    out = []
    prev = None
    for c in chars:
        if c != prev:
            out.append(c)
        prev = c
    return "".join(out)

def video_to_text(video_path: str, sample_every_n_frames: int = 3):
    cap = cv2.VideoCapture(video_path)
    preds = []
    frame_idx = 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        if frame_idx % sample_every_n_frames == 0:
            # save frame temporarily and predict
            with tempfile.NamedTemporaryFile(delete=False, suffix=".png") as tmp:
                cv2.imwrite(tmp.name, frame)
                pred, conf = predict_image(tmp.name)
                os.remove(tmp.name)
            preds.append(pred)

        frame_idx += 1

    cap.release()
    return collapse_repeats(preds)

if __name__ == "__main__":
    print(video_to_text("char_model/sample_inputs/test_video.mp4"))
