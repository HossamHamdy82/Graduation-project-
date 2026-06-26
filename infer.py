import os, json
import numpy as np
from PIL import Image
import tensorflow as tf

ART = os.path.join(os.path.dirname(__file__), "artifacts")
MODEL_PATH = os.path.join(ART, "cnn_char_model.keras")
LABELS_PATH = os.path.join(ART, "labels.json")
PREP_PATH = os.path.join(ART, "preprocess.json")

model = tf.keras.models.load_model(MODEL_PATH)

index_to_class = json.load(open(LABELS_PATH))
index_to_class = {int(k): v for k, v in index_to_class.items()}

prep = json.load(open(PREP_PATH))
IMG_SIZE = int(prep["img_height"])

def predict_image(img_path: str):
    img = Image.open(img_path).convert("RGB").resize((IMG_SIZE, IMG_SIZE))
    x = np.asarray(img, dtype=np.float32) / 255.0
    x = np.expand_dims(x, axis=0)
    probs = model.predict(x, verbose=0)[0]
    idx = int(np.argmax(probs))
    return index_to_class[idx], float(np.max(probs))

if __name__ == "__main__":
    test_img = os.path.join(os.path.dirname(__file__), "sample_inputs", "test1.png")
    pred, conf = predict_image(test_img)
    print("Pred:", pred, "Conf:", conf)
