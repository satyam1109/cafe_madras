import React, { useEffect, useMemo, useState } from "react";
import { Pencil, Search, ReceiptText, Trophy } from "lucide-react";
import { api, money, Modal, tableName, time } from "./common.jsx";

export function Menu({ menu, refresh }) {
  const [q, setQ] = useState(""),
    [edit, setEdit] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const filtered = menu.filter((i) =>
    (i.name + " " + i.category).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">Owner’s desk</div>
          <h1>Menu & prices</h1>
        </div>
      </div>
      <label className="search">
        <Search />
        <input
          type="search"
          placeholder="Find a menu item"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <div className="panel tablepanel">
        <table>
          <thead>
            <tr>
              <th>Menu item</th>
              <th>Price</th>
              <th>Voice shortcut</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((i) => (
              <tr key={i.id}>
                <td>
                  <b>{i.name}</b>
                  <small>
                    {i.section}
                    {!i.available ? " · Unavailable" : ""}
                  </small>
                </td>
                <td>{i.price === null ? "MRP" : money(i.price)}</td>
                <td>{i.voiceAliases.join(", ") || "—"}</td>
                <td>
                  <button
                    className="plain mini"
                    aria-label={"Edit " + i.name}
                    onClick={() => {
                      setEdit({ ...i, aliasesText: i.voiceAliases.join(", ") });
                      setError("");
                    }}
                  >
                    <Pencil size={14} /> Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal
          title={edit.name}
          close={() => {
            if (!busy) setEdit(null);
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setError("");
              try {
                await api(
                  "/menu/" + edit.id,
                  {
                    ...edit,
                    voiceAliases: edit.aliasesText
                      .split(",")
                      .map((v) => v.trim())
                      .filter(Boolean),
                  },
                  "PUT",
                );
                await refresh();
                setEdit(null);
              } catch (ex) {
                setError(ex.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {edit.variants ? (
              edit.variants.map((v, i) => (
                <label key={v.name}>
                  {v.name} price (₹)
                  <input
                    required
                    type="number"
                    min="1"
                    max="100000"
                    value={v.price || ""}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        variants: edit.variants.map((v, j) =>
                          j === i ? { ...v, price: Number(e.target.value) } : v,
                        ),
                      })
                    }
                  />
                </label>
              ))
            ) : edit.price !== null ? (
              <label>
                Unit price (₹)
                <input
                  required
                  type="number"
                  min="1"
                  max="100000"
                  value={edit.price || ""}
                  onChange={(e) =>
                    setEdit({ ...edit, price: Number(e.target.value) })
                  }
                />
              </label>
            ) : (
              <p>The cashier enters the printed pack MRP.</p>
            )}
            <label>
              Spoken shortcuts
              <input
                placeholder="Separate shortcuts with commas"
                value={edit.aliasesText}
                onChange={(e) =>
                  setEdit({ ...edit, aliasesText: e.target.value })
                }
              />
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={edit.available}
                onChange={(e) =>
                  setEdit({ ...edit, available: e.target.checked })
                }
              />{" "}
              Available at the counter
            </label>
            {error && (
              <p className="warning" role="alert">
                {error}
              </p>
            )}
            <button className="primary wide" disabled={busy}>
              Save changes
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
function startDate(today, period) {
  const date = new Date(today + "T00:00:00Z");
  if (period === "month") date.setUTCDate(1);
  if (period === "week")
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}
export function Reports({ today, screen, onBill, menu, revision }) {
  const [period, setPeriod] = useState("day"),
    [from, setFrom] = useState(today),
    [to, setTo] = useState(today);
  const [q, setQ] = useState(""),
    [records, setRecords] = useState([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [detail, setDetail] = useState(null);
  const sales = screen === "Sales overview",
    start = period === "custom" ? from : startDate(today, period),
    end = period === "custom" ? to : today;
  useEffect(() => {
    let stale = false;
    setLoading(true);
    setError("");
    setRecords([]);
    api("/bills?" + new URLSearchParams({ from: start, to: end }))
      .then((rows) => {
        if (!stale) setRecords(rows);
      })
      .catch((e) => {
        if (!stale) setError(e.message);
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [start, end, revision]);
  const paid = records.filter(
    (b) => b.paidDay && b.paidDay >= start && b.paidDay <= end,
  );
  const stats = useMemo(() => {
    const map = new Map(
      menu.map((i) => [
        i.id,
        { id: i.id, name: i.name, qty: 0, sales: 0, bills: new Set() },
      ]),
    );
    for (const bill of paid)
      for (const l of bill.lines) {
        const row = map.get(l.itemId);
        if (row) {
          row.qty += l.qty;
          row.sales += l.qty * l.price;
          row.bills.add(bill.id);
        }
      }
    return [...map.values()].sort(
      (a, b) => b.qty - a.qty || a.name.localeCompare(b.name),
    );
  }, [records, menu, start, end]);
  const bills = records.filter(
    (b) =>
      b.day >= start &&
      b.day <= end &&
      (
        "CM-" +
        b.id +
        " " +
        tableName(b.tableNumber) +
        " " +
        b.lines.map((l) => l.name).join(" ")
      )
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">{sales ? "Owner’s desk" : "Counter"}</div>
          <h1>{screen}</h1>
        </div>
      </div>
      <div className="chips periods">
        {Object.entries({
          day: "Today",
          week: "This week",
          month: "This month",
          custom: "Custom dates",
        }).map(([v, label]) => (
          <button
            key={v}
            aria-pressed={v === period}
            onClick={() => setPeriod(v)}
          >
            {label}
          </button>
        ))}
      </div>
      {period === "custom" && (
        <div className="dates">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
      )}
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      {loading && <p>Loading sales…</p>}
      {sales && (
        <div className="statgrid">
          <article>
            <small>Sales collected</small>
            <h2>{money(paid.reduce((a, b) => a + b.total, 0))}</h2>
          </article>
          <article>
            <small>Paid bills</small>
            <h2>{paid.length}</h2>
          </article>
          <article className="topitem">
            <small>
              <Trophy size={15} /> Most ordered item
            </small>
            <h2>{stats[0]?.qty ? stats[0].name : "No sales yet"}</h2>
            {stats[0]?.qty > 0 && <p>{stats[0].qty} sold</p>}
          </article>
        </div>
      )}
      <label className="search">
        <Search />
        <input
          type="search"
          placeholder={sales ? "Find item sales" : "Find a bill, table or item"}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <div className="panel tablepanel">
        <table>
          <thead>
            <tr>
              {(sales
                ? ["Item", "Units sold", "Bills", "Sales"]
                : ["Bill", "Table", "Time", "Total", "Status"]
              ).map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sales
              ? stats
                  .filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))
                  .map((r) => (
                    <tr key={r.id}>
                      <td>
                        <button className="text" onClick={() => setDetail(r)}>
                          {r.name}
                        </button>
                      </td>
                      <td>{r.qty}</td>
                      <td>{r.bills.size}</td>
                      <td>{money(r.sales)}</td>
                    </tr>
                  ))
              : bills.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <button className="text" onClick={() => onBill(b)}>
                        CM-{b.id}
                      </button>
                    </td>
                    <td>{tableName(b.tableNumber)}</td>
                    <td>
                      {b.day} · {time(b.created)}
                    </td>
                    <td>{money(b.total)}</td>
                    <td>{b.paid ? "Paid" : "Awaiting payment"}</td>
                  </tr>
                ))}
          </tbody>
        </table>
        {!sales && !bills.length && (
          <p className="empty">No bills in this period.</p>
        )}
      </div>
      {detail && (
        <Modal title={detail.name} close={() => setDetail(null)}>
          <p>
            {detail.qty} units · {detail.bills.size} bills ·{" "}
            {money(detail.sales)}
          </p>
          {[...detail.bills].map((id) => (
            <button
              className="plain"
              key={id}
              onClick={() => {
                setDetail(null);
                onBill(records.find((b) => b.id === id));
              }}
            >
              <ReceiptText size={14} /> CM-{id}
            </button>
          ))}
        </Modal>
      )}
    </>
  );
}
