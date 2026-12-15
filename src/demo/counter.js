import { baseMenu } from "../menu.js";

export const demoStorageKey = "cafe-madras.demo.v1";
const clone = (value) => structuredClone(value);
const day = (date) => date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const sum = (lines) => lines.reduce((n, line) => n + line.qty * line.price, 0);
const requireValue = (condition, message) => {
  if (!condition) throw new Error(message);
};
const validPrice = (price) => Number.isSafeInteger(price) && price > 0 && price <= 100000;

// A separate browser-only store for the public client preview. Real SQLite data
// and the normal HTTP API are never read or changed by this adapter.
export function createDemoCounter(storage, now = () => new Date()) {
  const visit = () => "demo-" + crypto.randomUUID();
  function seed() {
    const menu = baseMenu.map((item) => ({ ...clone(item), voiceAliases: item.name === "Hot coffee" ? ["coffee"] : [] }));
    const tables = Array.from({ length: 12 }, (_, i) => ({ number: i + 1, visit: visit(), bill: null, rounds: [] }));
    const bills = [];
    const line = (name, qty) => {
      const item = menu.find((i) => i.name === name);
      return { itemId: item.id, name, qty, price: item.price, variant: "" };
    };
    const today = day(now());
    for (let offset = 29; offset >= 0; offset--) {
      const date = new Date(today + "T12:00:00+05:30");
      date.setUTCDate(date.getUTCDate() - offset);
      const dateKey = day(date);
      for (let order = 0; order < 4; order++) {
        const lines = [line("Filter coffee", 2 + order), line(["Masala dosa", "Mysore paneer dosa", "Benne masala", "Rava masala dosa"][order], 1 + order % 2)];
        const created = dateKey + "T" + String(6 + order).padStart(2, "0") + ":15:00.000Z";
        bills.push({ id: bills.length + 1, visit: visit(), tableNumber: order + 1, created, day: dateKey, lines, total: sum(lines), paid: created, paidDay: dateKey, method: ["Cash", "UPI", "Card"][order % 3] });
      }
    }
    tables[0].rounds.push({ id: crypto.randomUUID(), position: 1, created: now().toISOString(), lines: [line("Masala dosa", 2), line("Filter coffee", 2)] });
    tables[2].rounds.push({ id: crypto.randomUUID(), position: 1, created: now().toISOString(), lines: [line("Rava masala dosa", 2)] });
    return { version: 1, menu, tables, bills, nextBill: bills.length + 1 };
  }
  function write(state) {
    try { storage.setItem(demoStorageKey, JSON.stringify(state)); }
    catch { throw new Error("The demo could not save in this browser. Allow site storage or free some space, then retry."); }
  }
  function read() {
    let raw;
    try { raw = storage.getItem(demoStorageKey); }
    catch { throw new Error("Enable browser storage to use this demo."); }
    if (!raw) { const state = seed(); write(state); return state; }
    try {
      const state = JSON.parse(raw);
      requireValue(state.version === 1 && Array.isArray(state.menu) && state.tables?.length === 12 && Array.isArray(state.bills) && Number.isSafeInteger(state.nextBill), "Invalid demo data");
      return state;
    } catch { throw new Error("The saved demo data could not be opened. Use Reset demo to restore the sample orders."); }
  }
  function reset() {
    const state = seed();
    write(state);
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
    for (const key of keys) if (key?.startsWith("cafe-madras.draft.demo-")) storage.removeItem(key);
    return state;
  }
  function request(path, input, method) {
    const state = read();
    const url = new URL(path, "https://demo.invalid");
    const route = url.pathname;
    const body = input || {};
    const table = (n) => {
      const entry = state.tables.find((t) => t.number === Number(n));
      requireValue(entry, "Choose a table from the floor.");
      return entry;
    };
    const bill = (id) => {
      const entry = state.bills.find((b) => b.id === Number(id));
      requireValue(entry, "Bill not found.");
      return entry;
    };
    const check = (entry) => {
      requireValue(entry.visit === body.visit && !entry.bill, "This table visit has closed. Reopen the table to continue.");
      requireValue(entry.rounds.length === body.round, "Another round was saved. Review the updated table before adding these items.");
    };
    if (route === "/counter" && input === undefined) return { menu: state.menu, tables: state.tables, today: day(now()), cloudVoice: false };
    if (route === "/bills" && input === undefined) {
      const from = url.searchParams.get("from"), to = url.searchParams.get("to");
      requireValue([from, to].every((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)) && from <= to, "Choose a valid date range.");
      return state.bills.filter((b) => (b.day >= from && b.day <= to) || (b.paidDay && b.paidDay >= from && b.paidDay <= to)).sort((a, b) => b.id - a.id);
    }
    let match = route.match(/^\/bills\/(\d+)$/);
    if (match && input === undefined) return bill(match[1]);
    match = route.match(/^\/tables\/(\d+)\/(rounds|bill)$/);
    let result;
    if (match && method === "POST") {
      const entry = table(match[1]);
      if (match[2] === "rounds") {
        requireValue(typeof body.id === "string" && body.id.length >= 8 && body.id.length <= 100, "Missing round identifier.");
        const prior = state.tables.flatMap((t) => t.rounds.map((r) => ({ ...r, visit: t.visit }))).find((r) => r.id === body.id);
        if (prior) {
          requireValue(prior.visit === body.visit && entry.visit === body.visit, "This round belongs to an earlier visit.");
          return entry;
        }
        check(entry);
        requireValue(Array.isArray(body.lines) && body.lines.length && body.lines.length <= 1000, "Add items before saving this round.");
        const lines = body.lines.map((l) => {
          const item = state.menu.find((i) => i.id === l.itemId);
          requireValue(item?.available, "An item is unavailable. Review the menu and your draft.");
          requireValue(Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= 999, "Review the item quantity.");
          const portion = item.variants?.find((v) => v.name === l.variant);
          requireValue(item.variants ? portion : !l.variant, "Choose a valid portion for " + item.name + ".");
          const price = portion?.price ?? item.price ?? l.price;
          requireValue(validPrice(price), "Enter the MRP for " + item.name + ".");
          requireValue(price === l.price, item.name + " has a new price. Review the updated price before saving.");
          return { itemId: item.id, name: item.name, qty: l.qty, price, variant: l.variant || "" };
        });
        entry.rounds.push({ id: body.id, position: body.round + 1, created: now().toISOString(), lines });
        result = entry;
      } else {
        requireValue(entry.visit === body.visit, "This visit has closed.");
        if (entry.bill) return bill(entry.bill);
        check(entry);
        const lines = entry.rounds.flatMap((r) => r.lines);
        requireValue(lines.length, "Save a round before billing the table.");
        result = { id: state.nextBill++, visit: entry.visit, tableNumber: entry.number, created: now().toISOString(), day: day(now()), lines, total: sum(lines), paid: null, paidDay: null, method: null };
        state.bills.push(result);
        entry.bill = result.id;
      }
    } else if ((match = route.match(/^\/bills\/(\d+)\/payment$/)) && method === "POST") {
      requireValue(["Cash", "UPI", "Card"].includes(body.method), "Choose a payment method.");
      result = bill(match[1]);
      if (!result.paid) {
        Object.assign(result, { paid: now().toISOString(), paidDay: day(now()), method: body.method });
        const entry = state.tables.find((t) => t.visit === result.visit && t.bill === result.id);
        if (entry) Object.assign(entry, { visit: visit(), bill: null, rounds: [] });
      }
    } else if ((match = route.match(/^\/menu\/([^/]+)$/)) && method === "PUT") {
      result = state.menu.find((i) => i.id === match[1]);
      requireValue(result, "Menu item not found.");
      requireValue(result.price === null ? body.price === null : validPrice(body.price), "Enter a valid menu price.");
      requireValue(typeof body.available === "boolean", "Choose availability.");
      requireValue(Array.isArray(body.voiceAliases) && body.voiceAliases.length <= 12 && body.voiceAliases.every((s) => typeof s === "string" && s.trim() && s.length <= 60), "Check the spoken shortcuts.");
      if (result.variants) {
        requireValue(result.variants.every((v, i) => validPrice(body.variants?.[i]?.price)), "Check both portion prices.");
        result.variants = result.variants.map((v, i) => ({ ...v, price: body.variants[i].price }));
      }
      Object.assign(result, { price: result.variants?.[0]?.price ?? body.price, available: body.available, voiceAliases: body.voiceAliases });
    } else throw new Error("This action is not available in the demo.");
    write(state);
    return result;
  }
  return { request: (path, body, method = "POST") => clone(request(path, body, method)), reset };
}

function browserOperation(action) {
  const run = () => action(createDemoCounter(window.localStorage));
  return navigator.locks ? navigator.locks.request("cafe-madras-demo", run) : Promise.resolve().then(run);
}
export const demoRequest = (...args) => browserOperation((counter) => counter.request(...args));
export const resetDemo = () => browserOperation((counter) => counter.reset());
