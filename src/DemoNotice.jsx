import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Modal } from "./common.jsx";

export default function DemoNotice({ disabled, onReset }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function reset() {
    setBusy(true);
    setError("");
    try {
      const { resetDemo } = await import("./demo/counter.js");
      await resetDemo();
      await onReset();
      setConfirm(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <aside className="demo-notice" aria-label="Client demo">
        <div>
          <strong>Client demo</strong>
          <span>Sample data · Changes stay in this browser.</span>
          <small>For voice ordering, try Chrome and allow microphone access.</small>
        </div>
        <button className="plain mini" disabled={disabled || busy} onClick={() => setConfirm(true)}>
          <RotateCcw size={14} /> Reset demo
        </button>
      </aside>
      {confirm && (
        <Modal title="Reset this demo?" close={() => { if (!busy) setConfirm(false); }}>
          <p>Restore the sample orders, sales and original menu prices. This clears the demo changes and unsaved demo items in this browser.</p>
          {error && <p className="warning" role="alert">{error}</p>}
          <div className="demo-reset-actions">
            <button className="plain" disabled={busy} onClick={() => setConfirm(false)}>Keep exploring</button>
            <button className="primary" disabled={busy} onClick={reset}>{busy ? "Resetting…" : "Restore sample data"}</button>
          </div>
        </Modal>
      )}
    </>
  );
}
