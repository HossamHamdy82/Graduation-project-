import cv2
import numpy as np
import mediapipe as mp

mp_holistic = mp.solutions.holistic

def mediapipe_detection(image, model):
    """
    Takes an OpenCV frame (BGR) and a MediaPipe model,
    converts color space, and makes a prediction.
    """
    image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)  # COLOR CONVERSION BGR 2 RGB
    image.flags.writeable = False
    results = model.process(image)
    image.flags.writeable = True
    image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)  # COLOR CONVERSION RGB 2 BGR
    return image, results


def extract_keypoints(results):
    """
    Extracts pose, left hand, and right hand landmarks and flattens them into a single 1D numpy array.
    Face landmarks are intentionally omitted to keep model shape small and focus on manual gestures.

    Total size: 
    Pose: 33 * 4 (x,y,z,visibility) = 132
    LH: 21 * 3 (x,y,z) = 63
    RH: 21 * 3 (x,y,z) = 63
    Total = 258
    """
    pose = np.array([[res.x, res.y, res.z, res.visibility] for res in results.pose_landmarks.landmark]).flatten() if results.pose_landmarks else np.zeros(33 * 4)
    lh = np.array([[res.x, res.y, res.z] for res in results.left_hand_landmarks.landmark]).flatten() if results.left_hand_landmarks else np.zeros(21 * 3)
    rh = np.array([[res.x, res.y, res.z] for res in results.right_hand_landmarks.landmark]).flatten() if results.right_hand_landmarks else np.zeros(21 * 3)
    return np.concatenate([pose, lh, rh])

def process_video_to_sequence(video_path, max_frames=30):
    """
    Opens a video, passes each frame through MediaPipe, 
    and returns a sequence of shape (max_frames, 258).
    Includes zero-padding or truncating if the video is too long/short.
    """
    cap = cv2.VideoCapture(video_path)
    sequence = []

    with mp_holistic.Holistic(min_detection_confidence=0.5, min_tracking_confidence=0.5) as holistic:
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            image, results = mediapipe_detection(frame, holistic)
            keypoints = extract_keypoints(results)
            sequence.append(keypoints)

            if len(sequence) == max_frames:
                break

    cap.release()

    sequence = np.array(sequence)
    if len(sequence) == 0:
        return np.zeros((max_frames, 258))
    if len(sequence) < max_frames:
        padding = np.zeros((max_frames - len(sequence), 258))
        sequence = np.concatenate([sequence, padding])
    return sequence
