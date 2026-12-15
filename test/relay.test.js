import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import WebSocket, { WebSocketServer } from "ws";
import { attachVoice } from "../server/voice.js";
import { openCounter } from "../server/counter.js";

test("audio streams in order; deltas arrive before Finish and a corrected final replaces them", async (t) => {
  const counter = openCounter(":memory:");
  const provider = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  await once(provider, "listening");
  const http = createServer();
  const relay = attachVoice(
    http,
    counter,
    () => true,
    "fixture",
    () => new WebSocket("ws://127.0.0.1:" + provider.address().port),
  );
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  t.after(() => {
    provider.close();
    relay.close();
    http.close();
    counter.close();
  });
  const packets = [];
  provider.on("connection", (up) =>
    up.on("message", (raw) => {
      const event = JSON.parse(raw);
      packets.push(event.type);
      if (event.type === "session.update") {
        const input = event.session.audio.input;
        assert.deepEqual(input.transcription.languages, ["en", "hi"]);
        assert.ok(input.transcription.keywords.includes("Masala dosa"));
        assert.equal(input.turn_detection, null);
        up.send(JSON.stringify({ type: "session.updated" }));
      } else if (event.type === "input_audio_buffer.append") {
        assert.equal(Buffer.from(event.audio, "base64").byteLength, 9600);
        up.send(
          JSON.stringify({
            type: "conversation.item.input_audio_transcription.delta",
            item_id: "p1",
            delta: "ek coffee",
          }),
        );
      } else if (event.type === "input_audio_buffer.commit") {
        up.send(
          JSON.stringify({
            type: "conversation.item.input_audio_transcription.completed",
            item_id: "p1",
            transcript: "do coffee",
          }),
        );
      }
    }),
  );
  const table = counter.table(3);
  const client = new WebSocket(
    "ws://127.0.0.1:" +
      http.address().port +
      "/api/voice?" +
      new URLSearchParams({ visit: table.visit, table: 3, round: 0 }),
  );
  const results = [];
  client.on("message", (raw) => {
    const event = JSON.parse(raw);
    results.push(event);
    if (event.type === "ready") client.send(Buffer.alloc(9600));
    if (event.type === "delta") client.send("finish");
  });
  await once(client, "close");
  assert.deepEqual(
    results.map((e) => e.type),
    ["ready", "delta", "final"],
  );
  assert.equal(results[2].text, "do coffee");
  assert.deepEqual(packets, [
    "session.update",
    "input_audio_buffer.append",
    "input_audio_buffer.commit",
  ]);
  assert.equal(counter.table(3).rounds.length, 0);
});
