import os
import json
import numpy as np
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense
from tensorflow.keras.callbacks import TensorBoard, EarlyStopping
from tensorflow.keras.utils import to_categorical
from mediapipe_utils import process_video_to_sequence

# Configuration
DATASET_PATH = r"C:\Users\COMPU ZONE\OneDrive\Documents\Graduation project\Graduation project system\grad_Arabic_dataset"
SEQUENCE_LENGTH = 30 # Fixed number of frames per video
FEATURES_COUNT = 258 # Pose + Left Hand + Right Hand

def get_actions():
    """Dynamically reads the names of all the video classes from the directory"""
    videos = [f for f in os.listdir(DATASET_PATH) if f.endswith(".mp4")]
    actions = [v.replace(".mp4", "") for v in videos]
    return np.array(actions)

def build_dataset(actions):
    """
    Parses every video in the dataset folder, converts it to 
    an extracted mediapipe landmark sequence, and constructs 
    the final X and y training tensors.
    """
    label_map = {label:num for num, label in enumerate(actions)}
    
    sequences, labels = [], []
    print("Building Dataset... this may take some time depending on your CPU.")
    
    for action in actions:
        video_filename = f"{action}.mp4"
        video_path = os.path.join(DATASET_PATH, video_filename)
        
        print(f"Processing ({label_map[action]+1}/{len(actions)}): {video_path}")
        
        # In a real environment you would loop over multiple samples per action here.
        # Since we have only 1 video per sign currently, we will generate just one sequence
        try:
            res = process_video_to_sequence(video_path, max_frames=SEQUENCE_LENGTH)
            sequences.append(res)
            labels.append(label_map[action])
        except Exception as e:
            print(f"Error processing {video_path}: {e}")
            
    X = np.array(sequences)
    y = to_categorical(labels, num_classes=len(actions)).astype(int)
    
    return X, y

def build_lstm_model(actions_count):
    """
    Constructs the LSTM Deep Learning architecture.
    """
    model = Sequential()
    # 64 LSTM units reading the (30 frames x 258 keypoint values) timeline
    model.add(LSTM(64, return_sequences=True, activation='relu', input_shape=(SEQUENCE_LENGTH, FEATURES_COUNT)))
    model.add(LSTM(128, return_sequences=True, activation='relu'))
    model.add(LSTM(64, return_sequences=False, activation='relu'))
    
    model.add(Dense(64, activation='relu'))
    model.add(Dense(32, activation='relu'))
    model.add(Dense(actions_count, activation='softmax')) # Output Layer classifying the signs
    
    model.compile(optimizer='Adam', loss='categorical_crossentropy', metrics=['categorical_accuracy'])
    return model

if __name__ == "__main__":
    
    # 1. Prepare Data
    actions = get_actions()
    print(f"Discovered {len(actions)} unique signs.")
    
    # Save the label mapping so the infer API knows what ID corresponds to what word
    with open("actions_map.json", "w", encoding="utf-8") as f:
        json.dump(actions.tolist(), f, ensure_ascii=False, indent=2)
        
    X, y = build_dataset(actions)
    
    print(f"Features (X) shape: {X.shape}")
    print(f"Labels (y) shape: {y.shape}")
    
    # 2. Build Model
    model = build_lstm_model(actions.shape[0])
    
    # Early stopping ensures the model stops training once it has mastered the single examples
    early_stop = EarlyStopping(monitor='loss', patience=15, restore_best_weights=True)
    
    # 3. Train Model
    print("Beginning LSTM Training...")
    model.fit(X, y, epochs=150, callbacks=[early_stop])
    
    # 4. Save Model Weights
    save_path = "action_lstm.h5"
    model.save(save_path)
    print(f"Model successfully saved to {save_path}!")
