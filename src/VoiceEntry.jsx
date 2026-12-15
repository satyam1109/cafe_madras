import React, { useEffect, useRef, useState } from "react";
import { Mic, Square, SlidersHorizontal, AudioLines } from "lucide-react";
import {
  browserRecognizer,
  startBrowserVoice,
  startCloudVoice,
} from "./voice/recognition.js";
import { parseOrder } from "./voice/parser.js";

export default function VoiceEntry({
  table,
  index,
  cloud,
  onLive,
  onAdd,
  disabled,
}) {
  const [status, setStatus] = useState("idle"),
    [text, setText] = useState(""),
    [error, setError] = useState("");
  const [settings, setSettings] = useState(false),
    [engine, setEngine] = useState(cloud ? "cloud" : "browser");
  const [lang, setLang] = useState(
    () => localStorage.getItem("cm.speechLanguage") || "en-IN",
  );
  const live = useRef(null),
    generation = useRef(0);
  const callbacks = useRef();
  callbacks.current = { onLive, onAdd, index };
  function clear() {
    generation.current++;
    live.current?.cancel();
    live.current = null;
    callbacks.current.onLive([], false);
  }
  useEffect(
    () => () => {
      clear();
    },
    [table.visit, table.rounds.length, table.bill],
  );
  function discard() {
    clear();
    setStatus("idle");
    setText("");
  }
  function start() {
    setError("");
    setText("");
    setSettings(false);
    const token = ++generation.current;
    const active = () => generation.current === token;
    const display = (value) => {
      if (active()) {
        setText(value);
        callbacks.current.onLive(
          parseOrder(value, callbacks.current.index),
          true,
        );
      }
    };
    const end = () => {
      generation.current++;
      live.current = null;
      setStatus("idle");
      callbacks.current.onLive([], false);
    };
    setStatus("starting");
    onLive([], true);
    try {
      const begin = engine === "cloud" ? startCloudVoice : startBrowserVoice;
      live.current = begin({
        table,
        language: lang,
        onStatus: (s) => {
          if (active()) setStatus(s);
        },
        onText: display,
        onFinal: (value) => {
          if (active()) {
            end();
            setText(value);
            callbacks.current.onAdd(parseOrder(value, callbacks.current.index));
          }
        },
        onError: (message) => {
          if (active()) {
            end();
            setText("");
            setError(message);
          }
        },
      });
    } catch (e) {
      end();
      setError(e.message);
    }
  }
  const active = status !== "idle";
  return (
    <section
      className={"voice " + (active ? "voice-active" : "")}
      aria-label="Voice ordering"
    >
      <div className="voice-top">
        <div className="voice-mark">
          <AudioLines size={23} />
        </div>
        <div className="voice-copy">
          <h3>Voice order</h3>
          <p>
            {status === "listening"
              ? "Listening · items appear in this round"
              : status === "starting"
                ? "Opening the microphone…"
                : status === "finishing"
                  ? "Confirming the last words…"
                  : "Say “ek coffee, chaar masala dosa”"}
          </p>
        </div>
        <button
          className={active ? "voice-button recording" : "voice-button"}
          disabled={disabled || status === "starting" || status === "finishing"}
          onClick={active ? () => live.current?.finish() : start}
        >
          {active ? <Square size={14} /> : <Mic size={16} />}{" "}
          {active ? "Finish" : "Speak order"}
        </button>
      </div>
      {text && (
        <p className="transcript" dir="auto">
          “{text}”
        </p>
      )}
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      <div className="voice-foot">
        <span>
          {engine === "cloud"
            ? "Live speech · English + हिन्दी"
            : "Browser voice · " +
              (lang === "hi-IN" ? "हिन्दी" : "English (India)")}
        </span>
        {active ? (
          <button className="text" onClick={discard}>
            Discard entry
          </button>
        ) : (
          <button
            className="text"
            aria-expanded={settings}
            onClick={() => setSettings(!settings)}
          >
            <SlidersHorizontal size={12} /> Voice settings
          </button>
        )}
      </div>
      {settings && (
        <div className="settings">
          {cloud && (
            <label>
              Speech service
              <select
                value={engine}
                onChange={(e) => setEngine(e.target.value)}
              >
                <option value="cloud">Live speech</option>
                <option value="browser">Browser voice</option>
              </select>
            </label>
          )}
          {engine === "browser" && (
            <label>
              Recognition language
              <select
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value);
                  localStorage.setItem("cm.speechLanguage", e.target.value);
                }}
              >
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">हिन्दी (भारत)</option>
              </select>
            </label>
          )}
          <small>
            {engine === "cloud"
              ? "Audio streams to OpenAI while the microphone is on."
              : browserRecognizer()
                ? "Your browser provides speech recognition and may process audio online."
                : "Browser voice is unavailable here. Use Chrome or set up the server speech key."}
          </small>
        </div>
      )}
    </section>
  );
}
