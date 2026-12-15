import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { baseMenu } from "../src/menu.js";

export class CounterError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function requireValue(condition, message, status) {
  if (!condition) throw new CounterError(message, status);
}
const validPrice = (value) =>
  Number.isSafeInteger(value) && value > 0 && value <= 100000;
export const cafeDate = (date = new Date()) =>
  date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const json = JSON.stringify;

export function openCounter(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS menu(id TEXT PRIMARY KEY, item TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tables(number INTEGER PRIMARY KEY, visit TEXT NOT NULL, bill INTEGER);
    CREATE TABLE IF NOT EXISTS rounds(id TEXT PRIMARY KEY, visit TEXT NOT NULL, position INTEGER NOT NULL,
      created TEXT NOT NULL, lines TEXT NOT NULL, UNIQUE(visit, position));
    CREATE TABLE IF NOT EXISTS bills(id INTEGER PRIMARY KEY AUTOINCREMENT, visit TEXT UNIQUE NOT NULL,
      tableNumber INTEGER NOT NULL, created TEXT NOT NULL, day TEXT NOT NULL, lines TEXT NOT NULL,
      total INTEGER NOT NULL, paid TEXT, paidDay TEXT, method TEXT);
    CREATE INDEX IF NOT EXISTS bills_day ON bills(day);
    CREATE INDEX IF NOT EXISTS bills_paid_day ON bills(paidDay);
  `);
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  transaction(() => {
    for (const item of baseMenu) {
      const voiceAliases = item.name === "Hot coffee" ? ["coffee"] : [];
      db.prepare("INSERT OR IGNORE INTO menu VALUES(?,?)").run(
        item.id,
        json({ ...item, voiceAliases }),
      );
    }
    for (let n = 1; n <= 12; n++)
      db.prepare("INSERT OR IGNORE INTO tables VALUES(?,?,NULL)").run(
        n,
        randomUUID(),
      );
  });
  const menu = () =>
    db
      .prepare("SELECT item FROM menu ORDER BY rowid")
      .all()
      .map((row) => JSON.parse(row.item));
  function table(number) {
    const entry = db
      .prepare("SELECT * FROM tables WHERE number = ?")
      .get(Number(number));
    requireValue(entry, "Choose a table from the floor.", 404);
    const rounds = db
      .prepare(
        "SELECT id,position,created,lines FROM rounds WHERE visit = ? ORDER BY position",
      )
      .all(entry.visit)
      .map((round) => ({ ...round, lines: JSON.parse(round.lines) }));
    return { ...entry, rounds };
  }
  function checkRound(number, input) {
    const current = table(number);
    requireValue(
      current.visit === input.visit && !current.bill,
      "This table visit has closed. Reopen the table to continue.",
      409,
    );
    requireValue(
      current.rounds.length === input.round,
      "Another round was saved. Review the updated table before adding these items.",
      409,
    );
    return current;
  }
  function saveRound(number, input) {
    return transaction(() => {
      requireValue(
        typeof input.id === "string" &&
          input.id.length >= 8 &&
          input.id.length <= 100,
        "Missing round identifier.",
      );
      const prior = db
        .prepare("SELECT visit FROM rounds WHERE id=?")
        .get(input.id);
      if (prior) {
        requireValue(
          prior.visit === input.visit && table(number).visit === input.visit,
          "This round belongs to an earlier visit.",
          409,
        );
        return table(number);
      }
      const current = checkRound(number, input);
      requireValue(
        Array.isArray(input.lines) &&
          input.lines.length &&
          input.lines.length <= 1000,
        "Add items before saving this round.",
      );
      const items = new Map(menu().map((item) => [item.id, item]));
      const lines = input.lines.map((line) => {
        const item = items.get(line.itemId);
        requireValue(
          item?.available,
          "An item is unavailable. Review the menu and your draft.",
          409,
        );
        requireValue(
          Number.isInteger(line.qty) && line.qty >= 1 && line.qty <= 999,
          "Review the item quantity.",
        );
        const variant = item.variants?.find((v) => v.name === line.variant);
        requireValue(
          item.variants ? variant : !line.variant,
          "Choose a valid portion for " + item.name + ".",
        );
        const price = variant?.price ?? item.price ?? line.price;
        requireValue(validPrice(price), "Enter the MRP for " + item.name + ".");
        requireValue(
          price === line.price,
          item.name +
            " has a new price. Review the updated price before saving.",
          409,
        );
        return {
          itemId: item.id,
          name: item.name,
          qty: line.qty,
          variant: line.variant || "",
          price,
        };
      });
      db.prepare("INSERT INTO rounds VALUES(?,?,?,?,?)").run(
        input.id,
        current.visit,
        input.round + 1,
        new Date().toISOString(),
        json(lines),
      );
      return table(number);
    });
  }
  function getBill(id) {
    const bill = db.prepare("SELECT * FROM bills WHERE id = ?").get(Number(id));
    requireValue(bill, "Bill not found.", 404);
    return { ...bill, lines: JSON.parse(bill.lines) };
  }
  function billTable(number, input) {
    return transaction(() => {
      const current = table(number);
      requireValue(
        current.visit === input.visit,
        "This visit has closed.",
        409,
      );
      if (current.bill) return getBill(current.bill);
      checkRound(number, input);
      const lines = current.rounds.flatMap((round) => round.lines);
      requireValue(lines.length, "Save a round before billing the table.");
      const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
      const now = new Date();
      const id = Number(
        db
          .prepare(
            "INSERT INTO bills(visit,tableNumber,created,day,lines,total) VALUES(?,?,?,?,?,?)",
          )
          .run(
            current.visit,
            Number(number),
            now.toISOString(),
            cafeDate(now),
            json(lines),
            total,
          ).lastInsertRowid,
      );
      db.prepare("UPDATE tables SET bill=? WHERE number=?").run(
        id,
        Number(number),
      );
      return getBill(id);
    });
  }
  function pay(id, method) {
    requireValue(
      ["Cash", "UPI", "Card"].includes(method),
      "Choose a payment method.",
    );
    return transaction(() => {
      const bill = getBill(id);
      if (!bill.paid) {
        const now = new Date();
        db.prepare("UPDATE bills SET paid=?,paidDay=?,method=? WHERE id=?").run(
          now.toISOString(),
          cafeDate(now),
          method,
          bill.id,
        );
        db.prepare(
          "UPDATE tables SET bill=NULL,visit=? WHERE visit=? AND bill=?",
        ).run(randomUUID(), bill.visit, bill.id);
      }
      return getBill(id);
    });
  }
  function updateItem(id, patch) {
    const row = db.prepare("SELECT item FROM menu WHERE id=?").get(id);
    requireValue(row, "Menu item not found.", 404);
    const item = JSON.parse(row.item);
    requireValue(
      item.price === null ? patch.price === null : validPrice(patch.price),
      "Enter a valid menu price.",
    );
    requireValue(typeof patch.available === "boolean", "Choose availability.");
    requireValue(
      Array.isArray(patch.voiceAliases) &&
        patch.voiceAliases.length <= 12 &&
        patch.voiceAliases.every(
          (s) => typeof s === "string" && s.trim().length > 0 && s.length <= 60,
        ),
      "Check the spoken shortcuts.",
    );
    if (item.variants) {
      requireValue(
        item.variants.every((v, i) => validPrice(patch.variants?.[i]?.price)),
        "Check both portion prices.",
      );
      item.variants = item.variants.map((v, i) => ({
        ...v,
        price: patch.variants[i].price,
      }));
    }
    Object.assign(item, {
      price: item.variants?.[0].price ?? patch.price,
      available: patch.available,
      voiceAliases: patch.voiceAliases,
    });
    db.prepare("UPDATE menu SET item=? WHERE id=?").run(json(item), id);
    return item;
  }
  function bills(start, end) {
    requireValue(
      [start, end].every((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)) && start <= end,
      "Choose a valid date range.",
    );
    return db
      .prepare(
        "SELECT * FROM bills WHERE (day BETWEEN ? AND ?) OR (paidDay BETWEEN ? AND ?) ORDER BY id DESC",
      )
      .all(start, end, start, end)
      .map((row) => ({ ...row, lines: JSON.parse(row.lines) }));
  }
  return {
    menu,
    table,
    checkRound,
    saveRound,
    billTable,
    getBill,
    pay,
    updateItem,
    bills,
    state: () => ({
      menu: menu(),
      tables: Array.from({ length: 12 }, (_, i) => table(i + 1)),
      today: cafeDate(),
    }),
    close: () => db.close(),
  };
}
