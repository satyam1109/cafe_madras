// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import Counter from "../src/Counter.jsx";
import { baseMenu } from "../src/menu.js";

const menu = baseMenu.map((i) => ({
  ...i,
  voiceAliases: i.name === "Hot coffee" ? ["coffee"] : [],
}));
const table = { number: 4, visit: "visit-4", rounds: [], bill: null };
let recognition;
class FakeSpeech {
  constructor() {
    recognition = this;
  }
  start() {
    this.onstart();
  }
  stop() {}
  abort() {}
  hear(text, final = false) {
    this.onresult({
      resultIndex: 0,
      results: [Object.assign([{ transcript: text }], { isFinal: final })],
    });
  }
}
const props = {
  table,
  menu,
  cloud: false,
  back: vi.fn(),
  switchTable: vi.fn(),
  refresh: vi.fn(),
  onBill: vi.fn(),
  onBusy: vi.fn(),
};
beforeEach(() => {
  localStorage.clear();
  window.SpeechRecognition = FakeSpeech;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
test("a revised live phrase replaces the sidebar preview, saves once at the menu price and supports undo", () => {
  render(<Counter {...props} />);
  const side = within(screen.getByRole("complementary"));
  fireEvent.click(screen.getByRole("button", { name: "Speak order" }));
  act(() => recognition.hear("ek coffee"));
  expect(side.getByText("1 × Hot coffee")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Save to Table 04" }).disabled,
  ).toBe(true);
  act(() => recognition.hear("do coffee aur chaar masala dosa"));
  expect(side.queryByText("1 × Hot coffee")).toBeNull();
  expect(side.getByText("2 × Hot coffee")).toBeTruthy();
  act(() => {
    recognition.hear("एक कॉफ़ी और चार मसाला डोसा", true);
    recognition.onend();
    recognition.onend();
  });
  expect(side.getByRole("button", { name: "Save to Table 04" }).disabled).toBe(
    false,
  );
  const stored = JSON.parse(localStorage.getItem("cafe-madras.draft.visit-4"));
  expect(stored.lines.map((l) => [l.name, l.qty, l.price])).toEqual([
    ["Hot coffee", 1, 120],
    ["Masala dosa", 4, 200],
  ]);
  expect(side.getAllByText("₹920").length).toBeGreaterThan(0);
  fireEvent.click(side.getByRole("button", { name: "Undo last voice entry" }));
  expect(side.getByText("This round is empty")).toBeTruthy();
});
test("partial errors and cancelled callbacks cannot enter another table; unresolved items block saving", () => {
  const view = render(<Counter key="first" {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Speak order" }));
  const old = recognition;
  act(() => old.hear("teen coffee"));
  fireEvent.click(screen.getByRole("button", { name: "Discard entry" }));
  view.rerender(
    <Counter
      key="second"
      {...props}
      table={{ ...table, number: 5, visit: "visit-5" }}
    />,
  );
  act(() => {
    old.hear("teen coffee", true);
    old.onend();
  });
  expect(localStorage.getItem("cafe-madras.draft.visit-5")).toBe(null);
  fireEvent.click(screen.getByRole("button", { name: "Speak order" }));
  act(() => {
    recognition.hear("दो इडली और एक कॉफी", true);
    recognition.onend();
  });
  expect(screen.getByText("Choose a portion")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Save to Table 05" }).disabled,
  ).toBe(true);
});

test("cloud capture buffers audio while connecting, flushes before commit, and releases the mic", async () => {
  const { startCloudVoice } = await import("../src/voice/recognition.js");
  let socket, node;
  class Socket {
    static OPEN = 1;
    constructor() {
      socket = this;
      this.readyState = 1;
      this.bufferedAmount = 0;
      this.sent = [];
    }
    send(data) {
      this.sent.push(data);
    }
    close() {
      this.readyState = 3;
    }
    event(data) {
      this.onmessage({ data: JSON.stringify(data) });
    }
  }
  const stop = vi.fn();
  const connect = () => ({ connect });
  const context = {
    state: "running",
    sampleRate: 24000,
    close: vi.fn(async () => {}),
    resume: async () => {},
    audioWorklet: { addModule: async () => {} },
    createMediaStreamSource: () => ({ connect }),
    createGain: () => ({ gain: {}, connect }),
  };
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        return context;
      }
    },
  );
  vi.stubGlobal(
    "AudioWorkletNode",
    class {
      constructor() {
        node = this;
        this.port = { postMessage: vi.fn() };
      }
      connect() {
        return { connect };
      }
      disconnect() {}
    },
  );
  vi.stubGlobal("WebSocket", Socket);
  const original = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: async () => ({ getTracks: () => [{ stop }] }) },
  });
  try {
    const onStatus = vi.fn(),
      onText = vi.fn(),
      onFinal = vi.fn(),
      onError = vi.fn();
    const take = startCloudVoice({ table, onStatus, onText, onFinal, onError });
    await vi.waitFor(() => expect(onStatus).toHaveBeenCalledWith("listening"));
    const first = new ArrayBuffer(1920),
      last = new ArrayBuffer(200);
    node.port.onmessage({ data: first });
    expect(socket.sent).toEqual([]);
    socket.event({ type: "ready" });
    socket.event({ type: "delta", id: "turn", text: "ek coffee" });
    expect(onText).toHaveBeenCalledWith("ek coffee");
    take.finish();
    expect(node.port.postMessage).toHaveBeenCalledWith("flush");
    node.port.onmessage({ data: last });
    node.port.onmessage({ data: "flushed" });
    expect(socket.sent).toEqual([first, last, "finish"]);
    expect(stop).toHaveBeenCalled();
    socket.event({ type: "final", id: "turn", text: "एक कॉफ़ी" });
    socket.event({ type: "final", id: "turn", text: "एक कॉफ़ी" });
    expect(onFinal).toHaveBeenCalledExactlyOnceWith("एक कॉफ़ी");
    expect(onError).not.toHaveBeenCalled();
  } finally {
    if (original) Object.defineProperty(navigator, "mediaDevices", original);
    else delete navigator.mediaDevices;
  }
});

test("old unresolved voice drafts can be rechecked and a damaged quantity needs confirmation", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  localStorage.setItem(
    "cafe-madras.draft.visit-4",
    JSON.stringify({
      id: "old-take",
      round: 0,
      lines: [
        {
          phrase: "tu rava masala dosa",
          reason: "Check the quantity",
          qty: null,
          key: "old-1",
          batch: "old",
        },
        {
          phrase: "to onion uttappam",
          reason: "Check the quantity",
          qty: null,
          key: "old-2",
          batch: "old",
        },
        {
          phrase: "ek bhi puri plane dosa",
          reason: "Choose a menu item",
          qty: 1,
          key: "old-3",
          batch: "old",
        },
      ],
    }),
  );
  render(<Counter {...props} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Recheck unclear items" }),
  );
  const updated = JSON.parse(localStorage.getItem("cafe-madras.draft.visit-4"));
  expect(updated.lines.slice(0, 2).map((l) => [l.name, l.qty, l.key])).toEqual([
    ["Rava masala dosa", 2, "old-1"],
    ["Onion uttappam", 2, "old-2"],
  ]);
  expect(
    screen.getByRole("button", { name: "Save to Table 04" }).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Review item/ }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByRole("combobox", { name: "Menu item" }).value).toBe("m5");
  expect(dialog.getByRole("spinbutton", { name: "Quantity" }).value).toBe("");
  fireEvent.change(dialog.getByRole("spinbutton", { name: "Quantity" }), {
    target: { value: "8" },
  });
  fireEvent.click(dialog.getByRole("button", { name: "Add to this round" }));
  expect(
    screen.getByRole("button", { name: "Save to Table 04" }).disabled,
  ).toBe(false);
  const corrected = JSON.parse(
    localStorage.getItem("cafe-madras.draft.visit-4"),
  ).lines;
  expect(corrected[2]).toMatchObject({
    name: "Ghee podi plain dosa",
    qty: 8,
    price: 220,
    key: "old-3",
    batch: "old",
  });
});

test("browser recognition works without assigning experimental menu hints", async () => {
  const { startBrowserVoice } = await import("../src/voice/recognition.js");
  class StandardSpeech extends FakeSpeech {
    get phrases() {
      return [];
    }
    set phrases(value) {
      throw new Error("Speech hints are unsupported");
    }
  }
  window.SpeechRecognition = StandardSpeech;
  const makePhrase = vi.fn();
  vi.stubGlobal("SpeechRecognitionPhrase", makePhrase);
  const onError = vi.fn(),
    onFinal = vi.fn();
  const take = startBrowserVoice({
    language: "en-IN",
    onStatus: vi.fn(),
    onText: vi.fn(),
    onError,
    onFinal,
  });
  recognition.hear("to rava masala dosa", true);
  recognition.onend();
  expect(makePhrase).not.toHaveBeenCalled();
  expect(onFinal).toHaveBeenCalledExactlyOnceWith("to rava masala dosa");
  expect(onError).not.toHaveBeenCalled();
  take.cancel();
});

test("service failures preserve earlier items and allow a fresh voice entry", () => {
  render(<Counter {...props} />);
  fireEvent.click(screen.getByRole("button", { name: /Hot coffee/ }));
  fireEvent.click(screen.getByRole("button", { name: "Speak order" }));
  const failed = recognition;
  act(() => failed.hear("three rava masala dosa"));
  act(() => {
    failed.onerror({ error: "service-not-allowed" });
    failed.onend();
  });
  expect(screen.getByRole("alert").textContent).toContain(
    "service-not-allowed",
  );
  expect(screen.getByRole("button", { name: "Speak order" }).disabled).toBe(
    false,
  );
  let saved = JSON.parse(localStorage.getItem("cafe-madras.draft.visit-4"));
  expect(saved.lines.map((l) => [l.name, l.qty])).toEqual([["Hot coffee", 1]]);
  fireEvent.click(screen.getByRole("button", { name: "Speak order" }));
  expect(recognition).not.toBe(failed);
  act(() => {
    recognition.hear("tu rava masala dosa", true);
    recognition.onend();
  });
  expect(screen.queryByRole("alert")).toBeNull();
  saved = JSON.parse(localStorage.getItem("cafe-madras.draft.visit-4"));
  expect(saved.lines.map((l) => [l.name, l.qty])).toEqual([
    ["Hot coffee", 1],
    ["Rava masala dosa", 2],
  ]);
});

test("unknown browser errors report their code and finalization failures release the session", async () => {
  const { startBrowserVoice } = await import("../src/voice/recognition.js");
  const onError = vi.fn(),
    onFinal = vi.fn();
  startBrowserVoice({
    language: "en-IN",
    onStatus: vi.fn(),
    onText: vi.fn(),
    onError,
    onFinal,
  });
  recognition.onerror({ error: "engine-unavailable" });
  recognition.onend();
  expect(onError).toHaveBeenCalledExactlyOnceWith(
    "Browser speech failed (engine-unavailable). Start a new voice entry.",
  );
  expect(onFinal).not.toHaveBeenCalled();
  const finishError = vi.fn();
  const take = startBrowserVoice({
    language: "en-IN",
    onStatus: vi.fn(),
    onText: vi.fn(),
    onError: finishError,
    onFinal,
  });
  recognition.stop = () => {
    throw new Error("Already stopped");
  };
  take.finish();
  expect(finishError).toHaveBeenCalledExactlyOnceWith(
    "The browser could not finish this voice entry. Start a new entry.",
  );
  take.cancel();
});

test("rechecking older Benne voice entries keeps each entry and restores its quantity", () => {
  localStorage.setItem(
    "cafe-madras.draft.visit-4",
    JSON.stringify({
      id: "benne-take",
      round: 0,
      lines: [
        {
          phrase: "to binny masala",
          reason: "Check item and quantity",
          qty: null,
          suggestions: ["m82"],
          key: "benne-1",
          batch: "benne",
        },
        {
          phrase: "to bene masla",
          reason: "Check item and quantity",
          qty: null,
          suggestions: ["m82"],
          key: "benne-2",
          batch: "benne",
        },
      ],
    }),
  );
  render(<Counter {...props} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Recheck unclear items" }),
  );
  const lines = JSON.parse(
    localStorage.getItem("cafe-madras.draft.visit-4"),
  ).lines;
  expect(lines.map((l) => [l.name, l.qty, l.price, l.key])).toEqual([
    ["Benne masala", 2, 260, "benne-1"],
    ["Benne masala", 2, 260, "benne-2"],
  ]);
  expect(screen.queryByText("Check item and quantity")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Save to Table 04" }).disabled,
  ).toBe(false);
});

test("unlisted speech differences appear live and old cheese entries recheck without losing quantities", () => {
  localStorage.setItem(
    "cafe-madras.draft.visit-4",
    JSON.stringify({
      id: "old-cheese-take",
      round: 0,
      lines: [
        {
          phrase: "9 che mysore masala dosa",
          reason: "Check item and quantity",
          qty: null,
          key: "cheese-old",
          batch: "old",
        },
      ],
    }),
  );
  render(<Counter {...props} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Recheck unclear items" }),
  );
  let stored = JSON.parse(localStorage.getItem("cafe-madras.draft.visit-4"));
  expect(stored.lines[0]).toMatchObject({
    itemId: "m16",
    name: "Cheese Mysore masala dosa",
    qty: 9,
    price: 290,
    key: "cheese-old",
    batch: "old",
  });
  expect(screen.queryByText("Check item and quantity")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Speak order" }));
  act(() => recognition.hear("two cranburry green soda"));
  const side = within(screen.getByRole("complementary"));
  expect(side.getByText("2 × Cranberry green soda")).toBeTruthy();
  act(() => recognition.hear("three cranburry green soda"));
  expect(side.queryByText("2 × Cranberry green soda")).toBeNull();
  expect(side.getByText("3 × Cranberry green soda")).toBeTruthy();
  act(() => {
    recognition.hear("three cranburry green soda", true);
    recognition.onend();
  });
  stored = JSON.parse(localStorage.getItem("cafe-madras.draft.visit-4"));
  expect(stored.lines.map((l) => [l.name, l.qty])).toEqual([
    ["Cheese Mysore masala dosa", 9],
    ["Cranberry green soda", 3],
  ]);
  expect(side.getByRole("button", { name: "Save to Table 04" }).disabled).toBe(
    false,
  );
});

function dictateOrder(text) {
  fireEvent.click(screen.getByRole("button", { name: "Speak order" }));
  act(() => {
    recognition.hear(text, true);
    recognition.onend();
  });
}

test("separate voice additions combine visually and undo removes only the latest take", () => {
  const view = render(<Counter {...props} />);
  dictateOrder("three mysore paneer dosa");
  dictateOrder("five mysore paneer dosa");
  let side = within(screen.getByRole("complementary"));
  expect(
    side.getAllByRole("button", { name: "Increase Mysore paneer dosa" }),
  ).toHaveLength(1);
  expect(side.getByText("8", { exact: true })).toBeTruthy();
  expect(side.getAllByText("₹2,400").length).toBeGreaterThan(0);
  fireEvent.click(
    side.getByRole("button", { name: "Increase Mysore paneer dosa" }),
  );
  expect(side.getByText("9", { exact: true })).toBeTruthy();
  fireEvent.click(side.getByRole("button", { name: "Undo last voice entry" }));
  expect(side.getByText("4", { exact: true })).toBeTruthy();
  view.unmount();
  render(<Counter {...props} />);
  side = within(screen.getByRole("complementary"));
  expect(side.getByText("4", { exact: true })).toBeTruthy();
  fireEvent.click(side.getByRole("button", { name: "Undo last voice entry" }));
  expect(side.getByText("1", { exact: true })).toBeTruthy();
  expect(
    side.queryByRole("button", { name: "Undo last voice entry" }),
  ).toBeNull();
});

test("existing separate draft rows combine on reload and quantity edits and removal affect the combined item", () => {
  const item = menu.find((i) => i.name === "Mysore paneer dosa");
  const line = {
    itemId: item.id,
    name: item.name,
    price: item.price,
    variant: "",
  };
  localStorage.setItem(
    "cafe-madras.draft.visit-4",
    JSON.stringify({
      id: "legacy-merged",
      round: 0,
      lines: [
        { ...line, qty: 3, key: "first", batch: "first-take" },
        { ...line, qty: 5, key: "second", batch: "second-take" },
      ],
    }),
  );
  render(<Counter {...props} />);
  const side = within(screen.getByRole("complementary"));
  expect(side.getByText("8", { exact: true })).toBeTruthy();
  fireEvent.click(
    side.getByRole("button", { name: "Decrease Mysore paneer dosa" }),
  );
  expect(side.getByText("7", { exact: true })).toBeTruthy();
  fireEvent.click(side.getByRole("button", { name: "Undo last voice entry" }));
  expect(side.getByText("3", { exact: true })).toBeTruthy();
  dictateOrder("five mysore paneer dosa");
  expect(side.getByText("8", { exact: true })).toBeTruthy();
  fireEvent.click(
    side.getByRole("button", { name: "Remove Mysore paneer dosa" }),
  );
  expect(side.getByText("This round is empty")).toBeTruthy();
  expect(localStorage.getItem("cafe-madras.draft.visit-4")).toBeNull();
});

test("all-items view and final bill review combine the current round with saved rounds", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const item = menu.find((i) => i.name === "Mysore paneer dosa");
  const savedTable = {
    ...table,
    rounds: [
      {
        id: "saved-round",
        position: 1,
        created: "2026-12-15T08:00:00Z",
        lines: [
          {
            itemId: item.id,
            name: item.name,
            qty: 3,
            price: item.price,
            variant: "",
          },
        ],
      },
    ],
  };
  render(<Counter {...props} table={savedTable} />);
  dictateOrder("five mysore paneer dosa");
  const side = within(screen.getByRole("complementary"));
  expect(side.getByText("5", { exact: true })).toBeTruthy();
  fireEvent.click(side.getByRole("button", { name: "All items" }));
  expect(side.getAllByText("8 × Mysore paneer dosa")).toHaveLength(1);
  fireEvent.click(side.getByRole("button", { name: "Generate bill" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getAllByText("8 × Mysore paneer dosa")).toHaveLength(1);
  expect(dialog.getAllByText("₹2,400")).toHaveLength(2);
});

test("grouping preserves different prices, portions and unresolved entries without changing source lines", async () => {
  const { groupOrderLines } = await import("../src/common.jsx");
  const item = menu.find((i) => i.name === "Mysore paneer dosa");
  const rows = [
    { itemId: item.id, name: item.name, qty: 3, price: 300, key: "a" },
    {
      itemId: item.id,
      name: item.name,
      qty: 5,
      price: 300,
      variant: "",
      key: "b",
    },
    { itemId: item.id, name: item.name, qty: 2, price: 330, key: "c" },
    {
      itemId: "m52",
      name: "Idli",
      qty: 1,
      price: 140,
      variant: "Plate",
      key: "d",
    },
    {
      itemId: "m52",
      name: "Idli",
      qty: 1,
      price: 80,
      variant: "Single",
      key: "e",
    },
    { phrase: "unclear", reason: "Choose an item", qty: 1, key: "f" },
    { phrase: "unclear", reason: "Choose an item", qty: 1, key: "g" },
  ];
  const original = structuredClone(rows);
  const grouped = groupOrderLines(rows);
  expect(grouped).toHaveLength(6);
  expect(grouped[0]).toMatchObject({ qty: 8, price: 300, keys: ["a", "b"] });
  expect(grouped[1]).toMatchObject({ qty: 2, price: 330 });
  expect(grouped.filter((l) => l.reason)).toHaveLength(2);
  expect(rows).toEqual(original);
});

function threeRoundsTable() {
  const makeLine = (name, qty) => {
    const item = menu.find((i) => i.name === name);
    return { itemId: item.id, name, qty, price: item.price, variant: "" };
  };
  return {
    ...table,
    rounds: [
      {
        id: "r1",
        position: 1,
        created: "2026-12-15T08:00:00Z",
        lines: [
          makeLine("Filter coffee", 1),
          makeLine("Rava masala dosa", 1),
          makeLine("Rava masala dosa", 1),
        ],
      },
      {
        id: "r2",
        position: 2,
        created: "2026-12-15T08:15:00Z",
        lines: [makeLine("Benne masala", 1)],
      },
      {
        id: "r3",
        position: 3,
        created: "2026-12-15T08:30:00Z",
        lines: [makeLine("Filter coffee", 2)],
      },
    ],
  };
}

test("All rounds groups items inside each saved round and All items combines the whole table", () => {
  render(<Counter {...props} table={threeRoundsTable()} />);
  const side = within(screen.getByRole("complementary"));
  fireEvent.click(side.getByRole("button", { name: "All rounds" }));
  const one = within(
    side.getByRole("region", { name: "Round 1", exact: true }),
  );
  const two = within(
    side.getByRole("region", { name: "Round 2", exact: true }),
  );
  const three = within(
    side.getByRole("region", { name: "Round 3", exact: true }),
  );
  expect(one.getByText("1 × Filter coffee")).toBeTruthy();
  expect(one.getAllByText("2 × Rava masala dosa")).toHaveLength(1);
  expect(one.getByText("₹620")).toBeTruthy();
  expect(two.getByText("1 × Benne masala")).toBeTruthy();
  expect(two.getAllByText("₹260")).toHaveLength(2);
  expect(two.queryByText(/Filter coffee/)).toBeNull();
  expect(three.getByText("2 × Filter coffee")).toBeTruthy();
  expect(three.getAllByText("₹240")).toHaveLength(2);
  expect(
    side.getByRole("heading", { name: "Table total ₹1,120" }),
  ).toBeTruthy();
  expect(side.queryByRole("button", { name: /Increase/ })).toBeNull();
  fireEvent.click(side.getByRole("button", { name: "All items" }));
  expect(side.getByText("3 × Filter coffee")).toBeTruthy();
  expect(
    side.queryByRole("region", { name: "Round 1", exact: true }),
  ).toBeNull();
});

test("All rounds labels the pending round and updates it after saving without duplicating it", () => {
  const saved = threeRoundsTable();
  const view = render(<Counter {...props} table={saved} />);
  dictateOrder("three filter coffee");
  const side = within(screen.getByRole("complementary"));
  fireEvent.click(side.getByRole("button", { name: "All rounds" }));
  let pending = within(
    side.getByRole("region", { name: "Round 4", exact: true }),
  );
  expect(pending.getByText("Not saved")).toBeTruthy();
  expect(pending.getByText("3 × Filter coffee")).toBeTruthy();
  expect(pending.getAllByText("₹360")).toHaveLength(2);
  fireEvent.click(pending.getByRole("button", { name: "Edit this round" }));
  expect(
    side
      .getByRole("button", { name: "This round" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    side.getByRole("button", { name: "Increase Filter coffee" }),
  ).toBeTruthy();
  fireEvent.click(side.getByRole("button", { name: "All rounds" }));
  const draft = JSON.parse(localStorage.getItem("cafe-madras.draft.visit-4"));
  view.rerender(
    <Counter
      {...props}
      table={{
        ...saved,
        rounds: [
          ...saved.rounds,
          {
            id: draft.id,
            position: 4,
            created: "2026-12-15T08:45:00Z",
            lines: draft.lines,
          },
        ],
      }}
    />,
  );
  pending = within(side.getByRole("region", { name: "Round 4", exact: true }));
  expect(pending.getByText("3 × Filter coffee")).toBeTruthy();
  expect(pending.queryByText("Not saved")).toBeNull();
  expect(
    side.queryByRole("region", { name: "Round 5", exact: true }),
  ).toBeNull();
  expect(localStorage.getItem("cafe-madras.draft.visit-4")).toBeNull();
});

test("All rounds handles empty tables and remains available on a billed visit", () => {
  const view = render(<Counter {...props} />);
  const side = within(screen.getByRole("complementary"));
  fireEvent.click(side.getByRole("button", { name: "All rounds" }));
  expect(side.getByText("No rounds yet")).toBeTruthy();
  expect(side.queryByText("This round is empty")).toBeNull();
  view.rerender(
    <Counter {...props} table={{ ...threeRoundsTable(), bill: 123 }} />,
  );
  expect(
    side.getByRole("region", { name: "Round 1", exact: true }),
  ).toBeTruthy();
  expect(
    side
      .getByRole("button", { name: "All rounds" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(side.queryByRole("button", { name: "This round" })).toBeNull();
  expect(side.queryByRole("button", { name: "Save to Table 04" })).toBeNull();
  fireEvent.click(side.getByRole("button", { name: "All items" }));
  expect(side.getByText("3 × Filter coffee")).toBeTruthy();
});

test("an unclear item stays visible in its pending round and blocks saving until reviewed", () => {
  render(<Counter {...props} />);
  dictateOrder("two idli");
  const side = within(screen.getByRole("complementary"));
  fireEvent.click(side.getByRole("button", { name: "All rounds" }));
  const round = within(
    side.getByRole("region", { name: "Round 1", exact: true }),
  );
  expect(round.getByText("2 × Idli")).toBeTruthy();
  expect(round.getByText("Choose a portion")).toBeTruthy();
  expect(round.getByText("Confirmed items")).toBeTruthy();
  expect(side.getByRole("button", { name: "Save to Table 04" }).disabled).toBe(
    true,
  );
  fireEvent.click(round.getByRole("button", { name: "Edit this round" }));
  expect(side.getByRole("button", { name: /Review item/ })).toBeTruthy();
});

test("a billed table shows saved rounds and their total even if this browser has an old draft", () => {
  const item = menu.find((i) => i.name === "Hot coffee");
  localStorage.setItem(
    "cafe-madras.draft.visit-4",
    JSON.stringify({
      id: "old-unsubmitted",
      round: 0,
      lines: [
        {
          itemId: item.id,
          name: item.name,
          price: 120,
          qty: 1,
          variant: "",
          key: "old-local",
        },
      ],
    }),
  );
  render(<Counter {...props} table={{ ...threeRoundsTable(), bill: 999 }} />);
  const side = within(screen.getByRole("complementary"));
  expect(
    side.getByRole("heading", { name: "Table total ₹1,120" }),
  ).toBeTruthy();
  fireEvent.click(side.getByRole("button", { name: "All rounds" }));
  expect(
    side.queryByRole("region", { name: "Round 4", exact: true }),
  ).toBeNull();
  expect(side.queryByText("Not saved")).toBeNull();
});
