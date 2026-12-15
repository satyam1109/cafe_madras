import test from "node:test";
import assert from "node:assert/strict";
import { openCounter } from "../server/counter.js";
import { makeIndex, parseOrder } from "../src/voice/parser.js";
const counter = openCounter(":memory:");
const menu = counter.menu(),
  index = makeIndex(menu);
const parse = (text) => parseOrder(text, index);
test("all 144 menu items are addressable, including named portions and pack sizes", () => {
  assert.equal(menu.length, 144);
  for (const item of menu) {
    const [line, ...extra] = parse(
      "two " + item.name + (item.variants ? " single" : ""),
    );
    assert.deepEqual(extra, [], item.name);
    if (item.price === null) assert.equal(line.reason, "Enter the pack MRP");
    else assert.equal(line.itemId, item.id, item.name);
  }
});
test("English, Romanized Hindi, Hindi script, and mixed numerals give identical order lines", () => {
  for (const text of [
    "ek coffee chaar masala dosa",
    "एक कॉफ़ी और चार मसाला डोसा",
    "१ हॉट कॉफी, ४ मसाला डोसा",
    "one hot coffee and four masala dosas",
    "One hot coffee, and four masala dosas.",
    "एक कॉफ़ी, और चार मसाला डोसा।",
    "1 coffee, चार masala dosa",
  ]) {
    assert.deepEqual(
      parse(text).map((l) => [l.name, l.qty, l.price]),
      [
        ["Hot coffee", 1, 120],
        ["Masala dosa", 4, 200],
      ],
      text,
    );
  }
  for (const [word, n] of [
    ["paanch", 5],
    ["बारह", 12],
    ["twenty-four", 24],
    ["इक्कीस", 21],
    ["९९", 99],
  ]) {
    assert.equal(parse(word + " coffee")[0].qty, n);
  }
});
test("ambiguous shortcuts, unknown food, MRP, missing quantities and portions need review", () => {
  for (const text of [
    "do idli",
    "ek water",
    "coffee",
    "one masala",
    "zero coffee",
    "-2 coffee",
    "1.5 coffee",
    "४ unknown food",
    "ek mystery coffee",
    "one hot coffee without sugar",
  ]) {
    assert.ok(
      parse(text).every((l) => l.reason),
      text,
    );
  }
  const duplicated = menu.map((i) =>
    i.name === "Filter coffee" ? { ...i, voiceAliases: ["coffee"] } : i,
  );
  assert.equal(
    parseOrder("ek coffee", makeIndex(duplicated))[0].reason,
    "Choose the intended item",
  );
  assert.equal(parse("दो सिंगल इडली")[0].price, 80);
  assert.equal(parse("2 rava masala dosa")[0].name, "Rava masala dosa");
  const unavailable = menu.map((i) =>
    i.name === "Hot coffee" ? { ...i, available: false } : i,
  );
  assert.equal(
    parseOrder("ek coffee", makeIndex(unavailable))[0].reason,
    "Item unavailable",
  );
});
test("server saves once, isolates tables, validates quantity and prices, snapshots rounds and bills", () => {
  const t = counter.table(4),
    rows = parse("ek coffee chaar masala dosa");
  const req = { visit: t.visit, round: 0, id: "round-test-101", lines: rows };
  assert.equal(counter.saveRound(4, req).rounds.length, 1);
  assert.equal(counter.saveRound(4, req).rounds.length, 1);
  assert.throws(() => counter.saveRound(1, req), /earlier visit/);
  assert.equal(counter.table(1).rounds.length, 0);
  assert.throws(
    () => counter.saveRound(4, { ...req, id: "round-test-stale" }),
    /Another round/,
  );
  const coffee = menu.find((i) => i.name === "Hot coffee");
  counter.updateItem(coffee.id, { ...coffee, price: 150 });
  const extra = { ...req, round: 1, id: "round-test-102", lines: [rows[0]] };
  assert.throws(() => counter.saveRound(4, extra), /new price/);
  assert.throws(
    () => counter.saveRound(4, { ...extra, lines: [{ ...rows[0], qty: -2 }] }),
    /quantity/,
  );
  counter.saveRound(4, { ...extra, lines: [{ ...rows[0], price: 150 }] });
  const bill = counter.billTable(4, { visit: t.visit, round: 2 });
  assert.equal(bill.total, 1070);
  assert.equal(bill.lines[0].price, 120);
  assert.equal(counter.billTable(4, { visit: t.visit, round: 2 }).id, bill.id);
  assert.throws(
    () => counter.checkRound(4, { visit: t.visit, round: 2 }),
    /closed/,
  );
  counter.pay(bill.id, "Cash");
  counter.pay(bill.id, "Cash");
  assert.notEqual(counter.table(4).visit, t.visit);
  assert.equal(counter.table(4).rounds.length, 0);
  assert.throws(() => counter.saveRound(4, req), /earlier visit/);
  assert.equal(counter.bills(bill.day, bill.day).length, 1);
});

test("quantity homophones are resolved with complete menu names across successive items", () => {
  const lines = parse(
    "two filter coffee tu rava masala dosa five hot coffee to onion uttappam",
  );
  assert.deepEqual(
    lines.map((l) => [l.name, l.qty, l.price]),
    [
      ["Filter coffee", 2, 120],
      ["Rava masala dosa", 2, 250],
      ["Hot coffee", 5, 120],
      ["Onion uttappam", 2, 200],
    ],
  );
  for (const word of ["to", "too", "tu"])
    assert.equal(parse(word + " rava masala dosa")[0].qty, 2);
  assert.deepEqual(
    parse("char plane dosa to onion plandoza").map((l) => [l.name, l.qty]),
    [
      ["Plain dosa", 4],
      ["Onion plain dosa", 2],
    ],
  );
  assert.equal(parse("ate ghee podi plain dosa")[0].qty, 8);
  assert.ok(parse("to mystery food").every((l) => l.reason));
});

test("damaged dish names suggest real items and leave the quantity for confirmation", () => {
  const [line] = parse("ek bhi puri plane dosa");
  assert.equal(line.reason, "Check item and quantity");
  assert.equal(line.qty, null);
  assert.equal(line.itemId, undefined);
  assert.deepEqual(line.suggestions, ["m5"]);
  assert.equal(parse("8 ghee podi plain dosa")[0].price, 220);
  const [unknownQuantity] = parse("something onion uttappam");
  assert.ok(unknownQuantity.reason);
  const [noQuantity] = parse("onion uttappam");
  assert.equal(noQuantity.itemId, "m68");
  assert.equal(noQuantity.qty, null);
  const duplicate = menu.map((i) =>
    i.name === "Filter coffee" ? { ...i, voiceAliases: ["coffee"] } : i,
  );
  assert.equal(
    parseOrder("to coffee", makeIndex(duplicate))[0].reason,
    "Choose the intended item",
  );
});

test("Benne speech spellings resolve to the full menu dish and its spoken quantity", () => {
  for (const phrase of ["to binny masala", "to bene masla", "to bene masala"]) {
    const [line, ...extra] = parse(phrase);
    assert.deepEqual(extra, []);
    assert.equal(line.itemId, "m82", phrase);
    assert.equal(line.name, "Benne masala", phrase);
    assert.equal(line.qty, 2, phrase);
    assert.equal(line.price, 260, phrase);
    assert.equal(line.reason, undefined, phrase);
  }
  assert.equal(parse("do bene dosa")[0].itemId, "m83");
  assert.ok(parse("to binny")[0].reason);
  assert.ok(parse("to bene masla without onion")[0].reason);
});
