import WebSocket, { WebSocketServer } from "ws";

export const liveModel = "gpt-live-transcribe";
export function transcriptionConfig(menu) {
  const vocabulary = menu
    .filter((i) => i.available)
    .flatMap((i) => [i.name, ...i.voiceAliases]);
  return {
    type: "session.update",
    session: {
      type: "transcription",
      audio: {
        input: {
          format: { type: "audio/pcm", rate: 24000 },
          turn_detection: null,
          transcription: {
            model: liveModel,
            delay: "low",
            languages: ["en", "hi"],
            keywords: [
              ...new Set(vocabulary.filter((s) => s && !/[<>\r\n]/.test(s))),
            ],
            prompt:
              "A cashier dictates quantities and South Indian café menu items, often mixing Hindi numbers and English dish names. Transcribe the spoken words, including quantities.",
          },
        },
      },
    },
  };
}
export function attachVoice(
  server,
  counter,
  allowed,
  apiKey,
  connect = () =>
    new WebSocket("wss://api.openai.com/v1/realtime?intent=transcription", {
      headers: { Authorization: "Bearer " + apiKey },
      handshakeTimeout: 8000,
      perMessageDeflate: false,
    }),
) {
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: 32000,
    perMessageDeflate: false,
  });
  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname !== "/api/voice") return;
    try {
      if (!allowed(req) || !apiKey) throw new Error();
      counter.checkRound(url.searchParams.get("table"), {
        visit: url.searchParams.get("visit"),
        round: Number(url.searchParams.get("round")),
      });
      sockets.handleUpgrade(req, socket, head, (client) =>
        sockets.emit("connection", client),
      );
    } catch {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    }
  });
  sockets.on("connection", (client) => {
    const upstream = connect();
    let ready = false,
      committed = false,
      bytes = 0;
    const send = (event) => {
      if (client.readyState === WebSocket.OPEN)
        client.send(JSON.stringify(event));
    };
    function fail(message) {
      send({ type: "error", message });
      client.close();
    }
    const timer = setTimeout(
      () => fail("The voice session timed out. Start a new entry."),
      120000,
    );
    upstream.on("open", () =>
      upstream.send(JSON.stringify(transcriptionConfig(counter.menu()))),
    );
    upstream.on("message", (raw) => {
      let event;
      try {
        event = JSON.parse(raw);
      } catch {
        return fail("Speech returned an invalid response. Try again.");
      }
      switch (event.type) {
        case "session.updated":
          ready = true;
          send({ type: "ready" });
          break;
        case "conversation.item.input_audio_transcription.delta":
          send({ type: "delta", id: event.item_id, text: event.delta });
          break;
        case "conversation.item.input_audio_transcription.completed":
          if (committed) {
            send({ type: "final", id: event.item_id, text: event.transcript });
            client.close();
          }
          break;
        case "conversation.item.input_audio_transcription.failed":
        case "error":
          fail(
            "Live transcription failed. Check the speech service or use browser voice.",
          );
          break;
      }
    });
    client.on("message", (raw, binary) => {
      if (!ready || committed || upstream.readyState !== WebSocket.OPEN) return;
      if (binary) {
        bytes += raw.byteLength;
        if (
          raw.byteLength % 2 ||
          bytes > 24000 * 2 * 120 ||
          upstream.bufferedAmount > 240000
        )
          return fail(
            "The audio stream fell behind. Please repeat this entry.",
          );
        upstream.send(
          JSON.stringify({
            type: "input_audio_buffer.append",
            audio: raw.toString("base64"),
          }),
        );
      } else if (String(raw) === "finish") {
        if (bytes < 4800) return fail("No speech captured. Try again.");
        committed = true;
        upstream.send(JSON.stringify({ type: "input_audio_buffer.commit" }));
      }
    });
    upstream.on("error", () =>
      fail(
        "The speech service could not connect. Try browser voice or select items manually.",
      ),
    );
    upstream.on("close", () => {
      if (client.readyState === WebSocket.OPEN)
        fail("The speech connection ended. Try again.");
    });
    client.on("error", () => client.terminate());
    client.on("close", () => {
      clearTimeout(timer);
      upstream.terminate();
    });
  });
  return sockets;
}
