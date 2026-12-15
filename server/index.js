import http from "node:http";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import { openCounter } from "./counter.js";
import { attachVoice } from "./voice.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = process.env.CAFE_DATA_DIR || path.join(root, "data");
mkdirSync(dir, { recursive: true });
const counter = openCounter(path.join(dir, "counter.sqlite"));
const port = Number(process.env.PORT || 4173);
const hosts = new Set(["localhost:" + port, "127.0.0.1:" + port]);
function allowed(req) {
  return (
    hosts.has(req.headers.host) &&
    req.headers.origin === "http://" + req.headers.host
  );
}
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  if (!hosts.has(req.headers.host)) return res.sendStatus(403);
  if (req.path.startsWith("/api/")) {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && !allowed(req)) return res.sendStatus(403);
  }
  next();
});
app.use(express.json({ limit: "192kb" }));
app.get("/api/counter", (req, res) =>
  res.json({
    ...counter.state(),
    cloudVoice: Boolean(process.env.OPENAI_API_KEY),
  }),
);
app.get("/api/bills", (req, res) =>
  res.json(counter.bills(req.query.from, req.query.to)),
);
app.get("/api/bills/:id", (req, res) =>
  res.json(counter.getBill(req.params.id)),
);
app.post("/api/tables/:n/rounds", (req, res) =>
  res.json(counter.saveRound(req.params.n, req.body)),
);
app.post("/api/tables/:n/bill", (req, res) =>
  res.json(counter.billTable(req.params.n, req.body)),
);
app.post("/api/bills/:id/payment", (req, res) =>
  res.json(counter.pay(req.params.id, req.body.method)),
);
app.put("/api/menu/:id", (req, res) =>
  res.json(counter.updateItem(req.params.id, req.body)),
);
app.use("/api", (req, res) => res.sendStatus(404));
app.use((error, req, res, next) =>
  res
    .status(error.status || 500)
    .json({
      error: error.status
        ? error.message
        : "Unable to complete the request. Please retry.",
    }),
);
const server = http.createServer(app);
attachVoice(server, counter, allowed, process.env.OPENAI_API_KEY);
if (process.argv.includes("--dev")) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root,
    server: { middlewareMode: true, hmr: { server } },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.join(root, "dist")));
  app.get("/", (req, res) => res.sendFile(path.join(root, "dist/index.html")));
}
server.listen(port, "127.0.0.1", () =>
  console.log("Cafe Madras counter is ready at http://localhost:" + port),
);
