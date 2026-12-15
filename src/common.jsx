import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
export const demoMode = import.meta.env.MODE === "demo";
export const money = (n) => "₹" + Number(n).toLocaleString("en-IN");
export const tableName = (n) => "Table " + String(n).padStart(2, "0");
export const total = (lines) =>
  lines.reduce((sum, l) => sum + (l.qty || 0) * (l.price || 0), 0);
export function groupOrderLines(lines) {
  const groups = new Map();
  const rows = [];
  for (const line of lines) {
    const identity = JSON.stringify([
      line.itemId,
      line.name,
      line.variant || "",
      line.price,
    ]);
    const existing = !line.reason && groups.get(identity);
    if (existing) {
      existing.qty += line.qty;
      existing.keys.push(line.key);
    } else {
      const row = { ...line, keys: [line.key] };
      rows.push(row);
      if (!line.reason) groups.set(identity, row);
    }
  }
  return rows;
}
export const time = (s) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(s));
export async function api(path, body, method = "POST") {
  if (demoMode) {
    const { demoRequest } = await import("./demo/counter.js");
    return demoRequest(path, body, method);
  }
  const response = await fetch(
    "/api" + path,
    body === undefined
      ? {}
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      error.error || "The counter could not save the request. Please retry.",
    );
  }
  return response.json();
}
export function Modal({ title, children, close }) {
  const dialog = useRef(null);
  useEffect(() => {
    const d = dialog.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <div className="modalhead">
        <h2>{title}</h2>
        <button className="icon" onClick={close} aria-label="Close dialog">
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
