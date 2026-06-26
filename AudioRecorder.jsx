import { useState, useRef } from "react";
import "../styles/AudioRecorder.css";

export default function AudioRecorder({ onRecordingComplete }) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/wav" });
        const file = new File([blob], "recording.wav", { type: "audio/wav" });
        setRecordedAudio(file);
        onRecordingComplete(file);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      alert("Microphone access denied or not available");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const clearRecording = () => {
    setRecordedAudio(null);
  };

  return (
    <div className="audio-recorder">
      {!recordedAudio ? (
        <div className="recording-controls">
          <button
            className={`record-btn ${isRecording ? "recording" : ""}`}
            onClick={isRecording ? stopRecording : startRecording}
          >
            <span className="icon">{isRecording ? "⏹️" : "🎤"}</span>
            {isRecording ? "Stop Recording" : "Start Recording"}
          </button>
          {isRecording && <p className="recording-status">Recording...</p>}
        </div>
      ) : (
        <div className="recording-preview">
          <p className="success-msg">✓ Recording captured</p>
          <audio controls src={URL.createObjectURL(recordedAudio)} />
          <button className="clear-btn" onClick={clearRecording}>
            Clear & Re-record
          </button>
        </div>
      )}
    </div>
  );
}
