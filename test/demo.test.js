import test from "node:test";
import assert from "node:assert/strict";
import { createDemoCounter, demoStorageKey } from "../src/demo/counter.js";

class Storage {
  values = new Map();
  get length() { return this.values.size; }
  key(i) { return [...this.values.keys()][i] ?? null; }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, value); }
  removeItem(key) { this.values.delete(key); }
}
function fixture() {
  const storage = new Storage();
  let date = new Date("2026-12-15T05:00:00Z");
  const counter = createDemoCounter(storage, () => date);
  const state = () => counter.request("/counter");
  const table = () => state().tables[3];
  const coffee = () => state().menu.find((i) => i.name === "Filter coffee");
  const line = (qty = 1) => ({ itemId: coffee().id, qty, price: coffee().price, variant: "" });
  const save = (lines, id = crypto.randomUUID()) => { const t = table(); return counter.request("/tables/4/rounds", { id, visit: t.visit, round: t.rounds.length, lines }); };
  const createBill = () => { const t = table(); return counter.request("/tables/4/bill", { visit: t.visit, round: t.rounds.length }); };
  return { counter, storage, state, table, coffee, line, save, createBill, date: (next) => { date = new Date(next); } };
}

test("demo starts with a usable menu, free tables and thirty days of independent sample sales", () => {
  const f = fixture();
  const state = f.state();
  assert.equal(state.menu.length, 144);
  assert.equal(state.tables.length, 12);
  assert.equal(state.cloudVoice, false);
  assert.equal(f.table().rounds.length, 0);
  assert.equal(f.table().bill, null);
  assert.equal(f.counter.request("/bills?from=2026-11-16&to=2026-12-15").length, 120);
  assert.equal(f.counter.request("/bills?from=2026-12-15&to=2026-12-15").length, 4);
  state.menu[0].price = 999;
  assert.notEqual(f.state().menu[0].price, 999);
});

test("rounds, changed prices, bills and payment survive reopening with immutable historical prices", () => {
  const f = fixture();
  const visit = f.table().visit;
  const id = crypto.randomUUID();
  f.save([f.line(2)], id);
  f.counter.request("/tables/4/rounds", { id, visit, round: 0, lines: [f.line(2)] });
  assert.equal(f.table().rounds.length, 1);
  f.counter.request("/menu/" + f.coffee().id, { ...f.coffee(), price: 130, voiceAliases: ["filter kaapi"] }, "PUT");
  f.save([f.line()]);
  const bill = f.createBill();
  assert.equal(bill.total, 370);
  assert.deepEqual(bill.lines.map((l) => l.price), [120, 130]);
  assert.equal(f.createBill().id, bill.id);
  f.counter.request(`/bills/${bill.id}/payment`, { method: "UPI" });
  const paid = f.counter.request(`/bills/${bill.id}/payment`, { method: "Cash" });
  assert.equal(paid.method, "UPI");
  assert.notEqual(f.table().visit, visit);
  assert.equal(f.table().rounds.length, 0);
  assert.equal(f.table().bill, null);
  const reopened = createDemoCounter(f.storage);
  assert.equal(reopened.request(`/bills/${bill.id}`).total, 370);
  assert.equal(reopened.request("/counter").tables[0].rounds.length, 1);
  assert.equal(reopened.request("/counter").menu.find((i) => i.id === f.coffee().id).price, 130);
});

test("invalid quantities, prices, portions and stale visits cannot partially save demo orders", () => {
  const f = fixture();
  const idli = f.state().menu.find((i) => i.name === "Idli");
  assert.throws(() => f.save([f.line(), { ...f.line(), qty: 0 }]), /quantity/);
  assert.equal(f.table().rounds.length, 0);
  assert.throws(() => f.save([{ ...f.line(), price: 1 }]), /new price/);
  assert.throws(() => f.save([{ itemId: idli.id, qty: 2, price: idli.price }]), /portion/);
  f.save([{ itemId: idli.id, qty: 2, price: 80, variant: "Single" }]);
  assert.equal(f.createBill().total, 160);
  assert.throws(() => f.save([f.line()]), /visit has closed/);
  assert.throws(() => f.counter.request("/bills?from=bad&to=2026-12-15"), /date range/);
});

test("sales include the payment day even when a bill was created on a previous day", () => {
  const f = fixture();
  f.save([f.line()]);
  const bill = f.createBill();
  f.date("2026-12-16T05:00:00Z");
  f.counter.request(`/bills/${bill.id}/payment`, { method: "Card" });
  const rows = f.counter.request("/bills?from=2026-12-16&to=2026-12-16");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].paidDay, "2026-12-16");
  assert.equal(rows[0].day, "2026-12-15");
});

test("reset restores sample data and removes only demo drafts", () => {
  const f = fixture();
  const oldVisit = f.table().visit;
  f.save([f.line(5)]);
  f.counter.request("/menu/" + f.coffee().id, { ...f.coffee(), price: 200 }, "PUT");
  f.storage.setItem("cafe-madras.draft." + oldVisit, "demo draft");
  f.storage.setItem("cafe-madras.draft.actual-visit", "real draft");
  f.storage.setItem("another-app", "unchanged");
  f.counter.reset();
  assert.equal(f.coffee().price, 120);
  assert.equal(f.table().rounds.length, 0);
  assert.notEqual(f.table().visit, oldVisit);
  assert.equal(f.storage.getItem("cafe-madras.draft." + oldVisit), null);
  assert.equal(f.storage.getItem("cafe-madras.draft.actual-visit"), "real draft");
  assert.equal(f.storage.getItem("another-app"), "unchanged");
});

test("corrupt data needs explicit reset and storage failures are visible", () => {
  const f = fixture();
  f.storage.setItem(demoStorageKey, "broken");
  assert.throws(f.state, /Reset demo/);
  assert.equal(f.storage.getItem(demoStorageKey), "broken");
  f.counter.reset();
  f.storage.setItem = () => { throw new Error("Quota exceeded"); };
  assert.throws(() => f.save([f.line()]), /could not save/);
  assert.equal(f.table().rounds.length, 0);
});
