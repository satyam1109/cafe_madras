import workletUrl from "./pcm-worklet.js?url";

export const browserRecognizer = () =>
  window.SpeechRecognition || window.webkitSpeechRecognition;
const friendlyErrors = {
  "not-allowed": "Allow microphone access in your browser, then try again.",
  "audio-capture": "No microphone is available. Check your input device.",
  network:
    "Browser speech could not connect. Check the connection or use menu search.",
  "no-speech": "No speech was heard. Try again closer to the microphone.",
  "language-not-supported":
    "This browser does not recognize the selected language. Try another voice engine or language.",
  aborted:
    "The browser interrupted voice input (aborted). Start a new voice entry.",
  "service-not-allowed":
    "This browser refused its speech service (service-not-allowed). Try the counter in desktop Chrome with microphone access enabled.",
  "phrases-not-supported":
    "The browser rejected speech hints (phrases-not-supported). Reload the counter to use the updated voice configuration.",
  "bad-grammar":
    "The browser rejected its voice configuration (bad-grammar). Reload the counter and try again.",
};
export function startBrowserVoice({
  language,
  onStatus,
  onText,
  onFinal,
  onError,
}) {
  const Speech = browserRecognizer();
  if (!Speech)
    throw new Error(
      "This browser has no speech recognizer. Open the counter in Chrome or configure live speech on the server.",
    );
  const recognition = new Speech();
  recognition.lang = language;
  recognition.interimResults = true;
  recognition.continuous = true;
  let ended = false,
    timer,
    stopping = false;
  const results = [];
  const transcript = () =>
    results
      .map((r) => r.text)
      .join(" ")
      .trim();
  function cancel() {
    ended = true;
    clearTimeout(timer);
    try {
      recognition.abort();
    } catch {}
  }
  function fail(message) {
    if (!ended) {
      cancel();
      onError(message);
    }
  }
  function finish() {
    if (ended || stopping) return;
    stopping = true;
    onStatus("finishing");
    clearTimeout(timer);
    timer = setTimeout(
      () => fail("Speech took too long to finish. Repeat this entry."),
      7000,
    );
    try {
      recognition.stop();
    } catch {
      fail("The browser could not finish this voice entry. Start a new entry.");
    }
  }
  recognition.onstart = () => {
    if (!ended && !stopping) {
      onStatus("listening");
      clearTimeout(timer);
      timer = setTimeout(finish, 90000);
    }
  };
  recognition.onresult = (event) => {
    if (ended) return;
    results.length = event.results.length;
    for (let i = event.resultIndex; i < event.results.length; i++) {
      results[i] = {
        text: event.results[i][0].transcript.trim(),
        final: event.results[i].isFinal,
      };
    }
    onText(transcript());
  };
  recognition.onend = () => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    if (results.length && results.every((r) => r.final) && transcript())
      onFinal(transcript());
    else
      onError(
        results.length
          ? "The browser did not finalize the phrase. Repeat it or use menu search."
          : friendlyErrors["no-speech"],
      );
  };
  recognition.onerror = (e) => {
    const code = typeof e.error === "string" && e.error ? e.error : "unknown";
    fail(
      friendlyErrors[code] ||
        "Browser speech failed (" + code + "). Start a new voice entry.",
    );
  };
  timer = setTimeout(
    () => fail("Microphone did not start. Check browser permissions."),
    15000,
  );
  try {
    recognition.start();
  } catch (error) {
    cancel();
    throw error;
  }
  return { finish, cancel };
}

export function startCloudVoice({ table, onStatus, onText, onFinal, onError }) {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext)
    throw new Error(
      "Microphone access requires localhost or HTTPS and a supported browser.",
    );
  const url = new URL("/api/voice", location.href);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  url.search = new URLSearchParams({
    table: table.number,
    visit: table.visit,
    round: table.rounds.length,
  });
  const ctx = new AudioContext({ sampleRate: 24000 });
  const socket = new WebSocket(url);
  let stream,
    worklet,
    ready = false,
    ended = false,
    flushed = false,
    stopping = false,
    recording = false,
    timer;
  let queue = [];
  const turns = new Map();
  function releaseMicrophone() {
    if (worklet) {
      worklet.port.onmessage = null;
      worklet.disconnect();
      worklet = null;
    }
    stream?.getTracks().forEach((t) => t.stop());
    if (ctx.state !== "closed") ctx.close().catch(() => {});
  }
  function cancel() {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    releaseMicrophone();
    queue = [];
    socket.close();
  }
  function fail(message) {
    if (!ended) {
      cancel();
      onError(message);
    }
  }
  function commitIfReady() {
    if (ready && flushed && !ended) socket.send("finish");
  }
  function finish() {
    if (ended || stopping) return;
    stopping = true;
    onStatus("finishing");
    clearTimeout(timer);
    timer = setTimeout(
      () => fail("The final transcript timed out. Please repeat this entry."),
      8000,
    );
    if (worklet) worklet.port.postMessage("flush");
    else {
      flushed = true;
      releaseMicrophone();
      commitIfReady();
    }
  }
  function watchdog() {
    if (ready && recording && !stopping) {
      clearTimeout(timer);
      timer = setTimeout(finish, 90000);
    }
  }
  timer = setTimeout(
    () => fail("Voice could not start. Check the microphone and connection."),
    15000,
  );
  socket.onmessage = (e) => {
    if (ended) return;
    const event = JSON.parse(e.data);
    if (event.type === "ready") {
      ready = true;
      queue.forEach((packet) => socket.send(packet));
      queue = [];
      commitIfReady();
      watchdog();
    } else if (event.type === "delta") {
      turns.set(event.id, (turns.get(event.id) || "") + event.text);
      onText([...turns.values()].join(" "));
    } else if (event.type === "final") {
      const text = event.text.trim();
      cancel();
      if (text) onFinal(text);
      else onError(friendlyErrors["no-speech"]);
    } else if (event.type === "error") fail(event.message);
  };
  socket.onerror = () =>
    fail(
      "Could not reach live transcription. Check the service or use browser voice.",
    );
  socket.onclose = () =>
    fail(
      "The speech connection ended before the order was confirmed. Please repeat it.",
    );
  async function capture() {
    const resume = ctx.resume();
    const module = ctx.audioWorklet.addModule(workletUrl);
    const mic = navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
    mic.then(
      (s) => {
        stream = s;
        if (ended || stopping) s.getTracks().forEach((t) => t.stop());
      },
      () => {},
    );
    await Promise.all([resume, module, mic]);
    if (ended || stopping) return;
    if (ctx.sampleRate !== 24000)
      throw new Error(
        "This device cannot capture the required audio format. Try browser voice.",
      );
    worklet = new AudioWorkletNode(ctx, "counter-microphone");
    worklet.port.onmessage = ({ data }) => {
      if (ended) return;
      if (data === "flushed") {
        flushed = true;
        releaseMicrophone();
        commitIfReady();
        return;
      }
      if (ready && socket.readyState === WebSocket.OPEN) {
        if (socket.bufferedAmount > 240000)
          return fail("Audio fell behind. Repeat this entry.");
        socket.send(data);
      } else if (queue.length < 375) queue.push(data);
      else fail("The connection is too slow. Try again.");
    };
    const source = ctx.createMediaStreamSource(stream);
    source.connect(worklet);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    worklet.connect(mute).connect(ctx.destination);
    recording = true;
    onStatus("listening");
    watchdog();
  }
  capture().catch((error) =>
    fail(
      error.name === "NotAllowedError"
        ? friendlyErrors["not-allowed"]
        : error.message,
    ),
  );
  return { finish, cancel };
}
