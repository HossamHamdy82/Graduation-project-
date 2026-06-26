import { useEffect } from "react";
import "../styles/ConfirmModal.css";

/**
 * Reusable confirmation dialog that replaces the native browser confirm().
 * Usage:
 *   <ConfirmModal
 *     isOpen={showModal}
 *     title="Delete Entry"
 *     message="Are you sure you want to delete this entry?"
 *     confirmLabel="Delete"
 *     onConfirm={() => { ... }}
 *     onCancel={() => setShowModal(false)}
 *     danger   // optional: makes the confirm button red
 *   />
 */
export default function ConfirmModal({
  isOpen,
  title = "Confirm",
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  danger = false,
}) {
  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => {
      if (e.key === "Escape") onCancel?.();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onCancel} role="dialog" aria-modal="true">
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">{title}</h3>
        {message && <p className="modal-message">{message}</p>}
        <div className="modal-actions">
          <button className="modal-cancel-btn" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            className={`modal-confirm-btn ${danger ? "danger" : ""}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
