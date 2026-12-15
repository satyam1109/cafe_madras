import React, { useState, useEffect, useCallback } from "react";
import { createRoot } from "react-dom/client";
import {
  Armchair,
  ReceiptText,
  ChartColumn,
  BookOpen,
  Coffee,
  ArrowUpRight,
  Printer,
  Check,
  Leaf,
} from "lucide-react";
import Counter, { readDraft } from "./Counter.jsx";
import { Menu, Reports } from "./Owner.jsx";
import DemoNotice from "./DemoNotice.jsx";
import {
  api,
  tableName,
  total,
  money,
  time,
  Modal,
  groupOrderLines,
  demoMode,
} from "./common.jsx";
import "./styles.css";

function Receipt({ bill, close, refresh }) {
  const [method, setMethod] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!bill.printOnOpen) return;
    const frame = requestAnimationFrame(() => window.print());
    return () => cancelAnimationFrame(frame);
  }, [bill.id, bill.printOnOpen]);
  const grouped = groupOrderLines(bill.lines);
  return (
    <Modal title={"Bill CM-" + bill.id} close={close}>
      <div className="receipt">
        <h2>café madras.</h2>
        <p>
          {tableName(bill.tableNumber)} · CM-{bill.id}
          <br />
          {bill.day} · {time(bill.created)}
        </p>
        {grouped.map((l, i) => (
          <div className="line" key={i}>
            <span>
              {l.qty} × {l.name} {l.variant}
              <small>{money(l.price)} each</small>
            </span>
            <b>{money(l.qty * l.price)}</b>
          </div>
        ))}
        <div className="line">
          <h3>Total</h3>
          <h3>{money(bill.total)}</h3>
        </div>
        <small>
          {bill.paid ? "Paid · " + bill.method : "Awaiting payment"}
        </small>
      </div>
      <div className="receipt-actions">
        <button className="plain wide" onClick={() => window.print()}>
          <Printer size={16} /> Print bill
        </button>
        {!bill.paid && (
          <>
            <label>
              Payment received by
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                <option value="">Select method</option>
                {["Cash", "UPI", "Card"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <button
              className="primary wide"
              disabled={!method || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api("/bills/" + bill.id + "/payment", { method });
                  await refresh();
                  close();
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Check size={16} /> Record payment
            </button>
          </>
        )}
        {error && <p className="warning">{error}</p>}
      </div>
    </Modal>
  );
}
const nav = [
  ["Tables", Armchair],
  ["Orders", ReceiptText],
  ["Sales overview", ChartColumn],
  ["Menu & prices", BookOpen],
];
function App() {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [screen, setScreen] = useState("Tables"),
    [selected, select] = useState(null);
  const [bill, setBill] = useState(null),
    [locked, lock] = useState(false),
    [revision, setRevision] = useState(0);
  const refresh = useCallback(async () => {
    const next = await api("/counter");
    setData(next);
    setError("");
    setRevision((v) => v + 1);
  }, []);
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, [refresh]);
  useEffect(() => {
    function focus() {
      if (!locked) refresh().catch((e) => setError(e.message));
    }
    window.addEventListener("focus", focus);
    function storage(event) {
      if (demoMode && event.key === "cafe-madras.demo.v1") focus();
    }
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("focus", focus);
      window.removeEventListener("storage", storage);
    };
  }, [locked, refresh]);
  function navigate(page) {
    if (locked) return;
    setScreen(page);
    select(null);
    setBill(null);
  }
  const table = data?.tables.find((t) => t.number === selected);
  function info(t) {
    const draft = readDraft(t);
    const saved = t.rounds.flatMap((r) => r.lines);
    return {
      status: t.bill
        ? "Awaiting payment"
        : saved.length
          ? "Dining"
          : draft.lines.length
            ? "Occupied"
            : "Available",
      amount: total(saved) + (t.bill ? 0 : total(draft.lines)),
    };
  }
  return (
    <div className="app">
      <nav>
        <div className="brand">
          <Coffee size={26} />
          <span>
            café
            <br />
            madras<span className="dot">.</span>
          </span>
        </div>
        <div className="navitems">
          {nav.map(([name, Icon], i) => (
            <React.Fragment key={name}>
              {(i === 0 || i === 2) && (
                <small className="navgroup">
                  {i === 0 ? "Counter" : "Management"}
                </small>
              )}
              <button
                disabled={locked}
                aria-current={screen === name ? "page" : undefined}
                onClick={() => navigate(name)}
              >
                <Icon size={18} />
                <span>{name}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
        <div className="navfoot">
          <Leaf size={16} /> Café Madras
        </div>
      </nav>
      <main>
        <div className="topbar">
          <span>
            Café Madras <b>/</b> {screen}
            {table && " / " + tableName(selected)}
          </span>
          {data && (
            <time>
              {new Date(data.today + "T12:00:00+05:30").toLocaleDateString(
                "en-IN",
                {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  timeZone: "Asia/Kolkata",
                },
              )}
            </time>
          )}
        </div>
        <div className="content">
          {demoMode && (
            <DemoNotice disabled={locked} onReset={async () => {
              setBill(null);
              select(null);
              setScreen("Tables");
              await refresh();
            }} />
          )}
          {error && (
            <p className="warning" role="alert">
              {error}{" "}
              <button
                className="text"
                onClick={() => refresh().catch((e) => setError(e.message))}
              >
                Retry
              </button>
            </p>
          )}
          {!data && !error && <p>Opening the counter…</p>}
          {data &&
            screen === "Tables" &&
            (table ? (
              <Counter
                key={table.visit}
                table={table}
                menu={data.menu}
                cloud={data.cloudVoice}
                back={() => select(null)}
                switchTable={select}
                refresh={refresh}
                onBill={setBill}
                onBusy={lock}
              />
            ) : (
              <>
                <div className="pagehead">
                  <div>
                    <div className="eyebrow">Table service</div>
                    <h1>Dining room</h1>
                    <p>Select a table to take an order or settle a bill.</p>
                  </div>
                  <div className="floor-count">
                    <span className="statusdot" />
                    {
                      data.tables.filter((t) => info(t).status === "Available")
                        .length
                    }{" "}
                    available
                  </div>
                </div>
                <div className="floor">
                  {data.tables.map((t) => {
                    const { status, amount } = info(t);
                    return (
                      <button
                        className={
                          "tablecard " +
                          (status === "Available" ? "free" : "occupied")
                        }
                        key={t.number}
                        onClick={() => select(t.number)}
                        aria-label={
                          "Open " + tableName(t.number) + ", " + status
                        }
                      >
                        <div className="tabletop">
                          <Armchair size={23} />
                          <span className="pill">{status}</span>
                        </div>
                        <h2>{tableName(t.number)}</h2>
                        <div className="tablebottom">
                          <span>
                            {status === "Available"
                              ? "Start order"
                              : money(amount) +
                                " · " +
                                t.rounds.length +
                                " saved rounds"}
                          </span>
                          <ArrowUpRight size={16} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ))}
          {data && screen === "Menu & prices" && (
            <Menu menu={data.menu} refresh={refresh} />
          )}
          {data && ["Orders", "Sales overview"].includes(screen) && (
            <Reports
              key={screen}
              today={data.today}
              screen={screen}
              onBill={setBill}
              menu={data.menu}
              revision={revision}
            />
          )}
        </div>
      </main>
      {bill && (
        <Receipt
          key={bill.id}
          bill={bill}
          close={() => setBill(null)}
          refresh={refresh}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
