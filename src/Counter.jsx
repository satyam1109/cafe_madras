import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  ChevronLeft,
  Search,
  Plus,
  Minus,
  Trash2,
  ReceiptText,
  Check,
  Mic,
  Undo2,
  Layers,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import VoiceEntry from "./VoiceEntry.jsx";
import AllRounds from "./AllRounds.jsx";
import { menuImages } from "./menuImages.js";
import { makeIndex, parseOrder } from "./voice/parser.js";
import {
  api,
  Modal,
  total,
  money,
  tableName,
  time,
  groupOrderLines,
} from "./common.jsx";

export const draftKey = (visit) => "cafe-madras.draft." + visit;
function emptyDraft(table) {
  return { id: crypto.randomUUID(), round: table.rounds.length, lines: [] };
}
export function readDraft(table) {
  try {
    return (
      JSON.parse(localStorage.getItem(draftKey(table.visit))) ||
      emptyDraft(table)
    );
  } catch {
    return emptyDraft(table);
  }
}
function writeDraft(table, draft) {
  if (draft.lines.length)
    localStorage.setItem(draftKey(table.visit), JSON.stringify(draft));
  else localStorage.removeItem(draftKey(table.visit));
}
function LineEditor({ menu, entry, onSave, close }) {
  const available = menu.filter((i) => i.available);
  const [query, setQuery] = useState("");
  const [id, setId] = useState(
    entry.itemId ||
      (entry.suggestions?.length === 1 &&
      available.some((i) => i.id === entry.suggestions[0])
        ? entry.suggestions[0]
        : ""),
  );
  const [qty, setQty] = useState(entry.qty ?? ""),
    [portion, setPortion] = useState(entry.variant || ""),
    [mrp, setMrp] = useState(entry.price || "");
  const item = available.find((i) => i.id === id);
  const shown = available
    .filter((i) => i.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort(
      (a, b) =>
        (entry.suggestions?.includes(b.id) ? 1 : 0) -
        (entry.suggestions?.includes(a.id) ? 1 : 0),
    );
  function submit(e) {
    e.preventDefault();
    if (!item) return;
    const price =
      item.variants?.find((v) => v.name === portion)?.price ??
      item.price ??
      Number(mrp);
    onSave({
      itemId: id,
      name: item.name,
      qty: Number(qty),
      price,
      variant: portion,
    });
  }
  return (
    <Modal title={entry.reason || entry.name || "Choose an item"} close={close}>
      <form onSubmit={submit}>
        {entry.phrase && <p className="quote">Heard “{entry.phrase}”</p>}
        {entry.itemId && (
          <p>
            <strong>{entry.name}</strong>
          </p>
        )}
        {!entry.itemId && (
          <>
            {entry.suggestions?.length > 0 && (
              <div className="suggestions" aria-label="Suggested menu items">
                <small>Suggested menu matches</small>
                {entry.suggestions
                  .map((suggestion) =>
                    available.find((i) => i.id === suggestion),
                  )
                  .filter(Boolean)
                  .map((i) => (
                    <button
                      type="button"
                      className="plain mini"
                      key={i.id}
                      aria-pressed={id === i.id}
                      onClick={() => {
                        setId(i.id);
                        setPortion("");
                        setMrp("");
                        setQuery("");
                      }}
                    >
                      {i.name}
                    </button>
                  ))}
              </div>
            )}
            <label>
              Find menu item
              <input
                type="search"
                placeholder="Search the menu"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
              Menu item
              <select
                required
                value={id}
                onChange={(e) => {
                  setId(e.target.value);
                  setPortion("");
                  setMrp("");
                }}
              >
                <option value="">Choose an item</option>
                {shown.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <label>
          Quantity
          <input
            required
            type="number"
            min="1"
            max="999"
            step="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        {item?.variants && (
          <label>
            Portion
            <select
              required
              value={portion}
              onChange={(e) => setPortion(e.target.value)}
            >
              <option value="">Choose a portion</option>
              {item.variants.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} · {money(v.price)}
                </option>
              ))}
            </select>
          </label>
        )}
        {item && item.price === null && (
          <label>
            Pack MRP (₹)
            <input
              required
              type="number"
              min="1"
              max="100000"
              step="1"
              value={mrp}
              onChange={(e) => setMrp(e.target.value)}
            />
          </label>
        )}
        <button className="primary wide" disabled={!item}>
          Add to this round
        </button>
      </form>
    </Modal>
  );
}
const favs = [
  "Masala dosa",
  "Idli",
  "Filter coffee",
  "Hot coffee",
  "Benne masala",
  "Vada",
  "Onion uttappam",
  "Rava masala dosa",
];
export default function Counter({
  table,
  menu,
  cloud,
  back,
  switchTable,
  refresh,
  onBill,
  onBusy,
}) {
  const [draft, setDraft] = useState(() => readDraft(table)),
    [live, setLive] = useState([]),
    [mic, setMic] = useState(false);
  const [category, setCategory] = useState("All items"),
    [search, setSearch] = useState(""),
    [limit, setLimit] = useState(12);
  const [scope, setScope] = useState("round"),
    [edit, setEdit] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState(""),
    [review, setReview] = useState(false);
  const operation = useRef(false),
    searchBox = useRef(null);
  const index = useMemo(() => makeIndex(menu), [menu]);
  const categories = useMemo(
    () => ["All items", ...new Set(menu.map((i) => i.category))],
    [menu],
  );
  const items = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = menu.filter(
      (i) =>
        i.available &&
        (query
          ? query
              .split(/\s+/)
              .every((t) =>
                (i.name + " " + i.aliases + " " + i.voiceAliases.join(" "))
                  .toLowerCase()
                  .includes(t),
              )
          : category === "All items" || i.category === category),
    );
    if (!query && category === "All items")
      filtered.sort(
        (a, b) =>
          (favs.includes(a.name) ? favs.indexOf(a.name) : 99) -
          (favs.includes(b.name) ? favs.indexOf(b.name) : 99),
      );
    return filtered;
  }, [menu, category, search]);
  useEffect(() => {
    onBusy(mic || busy);
    return () => onBusy(false);
  }, [mic, busy, onBusy]);
  useEffect(() => {
    const key = (e) => {
      if (
        e.key === "/" &&
        !["INPUT", "SELECT", "TEXTAREA"].includes(
          document.activeElement?.tagName,
        ) &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        searchBox.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (
      table.rounds.some((r) => r.id === draft.id) ||
      (!draft.lines.length && draft.round !== table.rounds.length)
    ) {
      const clean = emptyDraft(table);
      writeDraft(table, clean);
      setDraft(clean);
    }
  }, [table, draft]);
  function change(lines, round = draft.round) {
    const next = { id: crypto.randomUUID(), round, lines };
    setDraft(next);
    writeDraft(table, next);
    setError("");
  }
  function add(line) {
    const old = draft.lines.find(
      (l) =>
        !l.batch &&
        l.name === line.name &&
        l.itemId === line.itemId &&
        l.variant === line.variant &&
        l.price === line.price &&
        l.qty + line.qty <= 999,
    );
    if (old)
      change(
        draft.lines.map((l) =>
          l === old ? { ...l, qty: l.qty + line.qty } : l,
        ),
      );
    else change([...draft.lines, { ...line, key: crypto.randomUUID() }]);
    setScope("round");
  }
  function handleVoice(lines) {
    if (!lines.length) {
      setError("No items were heard. Try again.");
      return;
    }
    const batch = crypto.randomUUID();
    change([
      ...draft.lines,
      ...lines.map((l) => ({ ...l, batch, key: crypto.randomUUID() })),
    ]);
    setScope("round");
    setAnnounce("Voice entry added to this round.");
  }
  function chooseItem(item) {
    if (item.variants || item.price === null) {
      setEdit({ itemId: item.id, name: item.name, qty: 1 });
      return;
    }
    add({
      itemId: item.id,
      name: item.name,
      price: item.price,
      qty: 1,
      variant: "",
    });
  }
  const saved = table.rounds.flatMap((r) => r.lines),
    known = table.bill ? [] : draft.lines.filter((l) => !l.reason),
    needsReview = draft.lines.some((l) => l.reason);
  const draftRows = groupOrderLines(draft.lines);
  const allRows = groupOrderLines([
    ...saved,
    ...(table.bill ? [] : draft.lines),
  ]);
  const showingRounds = scope === "rounds";
  const showingAll = !showingRounds && (scope === "all" || table.bill);
  const stale = draft.lines.length > 0 && draft.round !== table.rounds.length;
  const lastBatch = draft.lines.findLast((l) => l.batch)?.batch;
  const liveAmount = total(live.filter((l) => !l.reason));
  const billTotal = total(saved) + total(known) + liveAmount;
  const blocked = busy || mic || needsReview || stale;
  async function save(bill = false, printOnOpen = false) {
    if (operation.current || blocked) return;
    operation.current = true;
    setBusy(true);
    setError("");
    setReview(false);
    try {
      let current = table;
      if (draft.lines.length) {
        current = await api("/tables/" + table.number + "/rounds", {
          id: draft.id,
          visit: table.visit,
          round: draft.round,
          lines: draft.lines.map(({ itemId, qty, price, variant }) => ({
            itemId,
            qty,
            price,
            variant,
          })),
        });
        const clean = emptyDraft(current);
        setDraft(clean);
        writeDraft(table, clean);
      }
      if (bill) {
        const receipt = await api("/tables/" + table.number + "/bill", {
          visit: table.visit,
          round: current.rounds.length,
        });
        onBill({ ...receipt, printOnOpen });
      } else
        setAnnounce(
          "Round " +
            current.rounds.length +
            " saved to " +
            tableName(table.number) +
            ".",
        );
      await refresh();
    } catch (e) {
      setError(e.message);
      await refresh().catch(() => {});
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }
  const changed = draft.lines.some((l) => {
    const item = menu.find((i) => i.id === l.itemId);
    if (l.reason) return false;
    const now =
      item?.variants?.find((v) => v.name === l.variant)?.price ?? item?.price;
    return !item?.available || (now != null && now !== l.price);
  });
  function updatePrices() {
    change(
      draft.lines.map((l) => {
        if (l.reason) return l;
        const item = menu.find((i) => i.id === l.itemId);
        if (!item?.available)
          return {
            ...l,
            itemId: undefined,
            phrase: l.name,
            reason: "Item unavailable",
            suggestions: [],
          };
        return {
          ...l,
          price:
            item.variants?.find((v) => v.name === l.variant)?.price ??
            item.price ??
            l.price,
        };
      }),
    );
  }
  return (
    <>
      <button className="back text" disabled={mic || busy} onClick={back}>
        <ChevronLeft size={15} /> All tables
      </button>
      <div className="pagehead">
        <div>
          <div className="eyebrow">Running order</div>
          <h1>{tableName(table.number)}</h1>
        </div>
        <label className="switch">
          Switch table
          <select
            aria-label="Switch table"
            value={table.number}
            disabled={busy || mic}
            onChange={(e) => switchTable(Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {tableName(i + 1)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="counter-layout">
        <section>
          {!table.bill ? (
            <>
              <VoiceEntry
                key={table.visit + "-" + table.rounds.length}
                table={table}
                index={index}
                cloud={cloud}
                disabled={busy || Boolean(stale)}
                onLive={(rows, active) => {
                  setLive(rows);
                  setMic(active);
                  if (active) setScope("round");
                }}
                onAdd={handleVoice}
              />
              <label className="search">
                <Search size={18} />
                <input
                  ref={searchBox}
                  type="search"
                  aria-label="Search menu items"
                  placeholder="Search menu items"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setLimit(12);
                  }}
                />
                <kbd>/</kbd>
              </label>
              <div className="chips">
                {categories.map((c) => (
                  <button
                    aria-pressed={c === category}
                    key={c}
                    onClick={() => {
                      setCategory(c);
                      setSearch("");
                      setLimit(12);
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="sectionhead">
                <h2>
                  {search
                    ? "Search results"
                    : category === "All items"
                      ? "Counter favourites"
                      : category}
                </h2>
                <small>{items.length} items</small>
              </div>
              <div className="items">
                {items.slice(0, limit).map((i) => (
                  <button
                    key={i.id}
                    className="item"
                    disabled={busy}
                    onClick={() => chooseItem(i)}
                  >
                    {menuImages[i.id] && (
                      <img
                        className="item-photo"
                        src={menuImages[i.id]}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                    <small>{i.section}</small>
                    <strong>{i.name}</strong>
                    <span>
                      {i.price === null ? "MRP" : money(i.price)}
                      <Plus size={16} />
                    </span>
                  </button>
                ))}
              </div>
              {!items.length && (
                <p className="empty">No matching menu items.</p>
              )}
              {items.length > limit && (
                <button
                  className="more plain"
                  onClick={() => setLimit(limit + 24)}
                >
                  Show more items
                </button>
              )}
            </>
          ) : (
            <div className="panel">
              <h2>Awaiting payment</h2>
              <p>The final bill is ready for this visit.</p>
              <button
                className="primary"
                onClick={async () => {
                  try {
                    onBill(await api("/bills/" + table.bill));
                  } catch (e) {
                    setError(e.message);
                  }
                }}
              >
                <ReceiptText size={16} /> Open bill
              </button>
            </div>
          )}
          {table.rounds.length > 0 && (
            <div className="history">
              <h2>Saved rounds</h2>
              {table.rounds.map((r) => (
                <details key={r.id}>
                  <summary>
                    <Layers size={16} /> Round {r.position}
                    <small>{time(r.created)}</small>
                    <b>{money(total(r.lines))}</b>
                  </summary>
                  {groupOrderLines(r.lines).map((l, i) => (
                    <p key={i}>
                      {l.qty} × {l.name} {l.variant}
                      <span>{money(l.price * l.qty)}</span>
                    </p>
                  ))}
                </details>
              ))}
            </div>
          )}
        </section>
        <aside className="cart" aria-label="Order sidebar">
          <div className="cart-head">
            <div className="eyebrow">Table order</div>
            <h2>{tableName(table.number)}</h2>
          </div>
          <div className="tabs" aria-label="Order views">
            {!table.bill && (
              <button
                aria-pressed={scope === "round"}
                onClick={() => setScope("round")}
              >
                This round
              </button>
            )}
            <button aria-pressed={!!showingAll} onClick={() => setScope("all")}>
              All items
            </button>
            <button
              aria-pressed={showingRounds}
              onClick={() => setScope("rounds")}
            >
              All rounds
            </button>
          </div>
          {showingRounds && (
            <AllRounds
              rounds={table.rounds}
              draftLines={table.bill ? [] : draft.lines}
              onEditDraft={() => setScope("round")}
            />
          )}
          {showingAll &&
            allRows
              .filter((l) => !l.reason)
              .map((l, i) => (
                <div className="line" key={i}>
                  <span>
                    {l.qty} × {l.name} {l.variant}
                  </span>
                  <b>{money(l.price * l.qty)}</b>
                </div>
              ))}
          {!showingRounds &&
            !table.bill &&
            draftRows
              .filter((l) => !showingAll || l.reason)
              .map((l) => (
                <div
                  className={"draftline " + (l.reason ? "unresolved" : "")}
                  key={l.key}
                >
                  <div className="line">
                    <div>
                      <strong>{l.name || l.phrase}</strong>
                      <small>
                        {l.reason ||
                          [l.variant, money(l.price) + " each"]
                            .filter(Boolean)
                            .join(" · ")}
                      </small>
                    </div>
                    {!l.reason && <b>{money(l.price * l.qty)}</b>}
                  </div>
                  <div className="adjust">
                    {l.reason ? (
                      <button
                        className="text"
                        disabled={busy}
                        onClick={() => setEdit(l)}
                      >
                        Review item <ChevronRight size={14} />
                      </button>
                    ) : (
                      <>
                        <button
                          aria-label={"Decrease " + l.name}
                          disabled={busy}
                          onClick={() =>
                            change(
                              draft.lines.flatMap((x) =>
                                x.key !== l.keys.at(-1)
                                  ? [x]
                                  : x.qty > 1
                                    ? [{ ...x, qty: x.qty - 1 }]
                                    : [],
                              ),
                            )
                          }
                        >
                          <Minus />
                        </button>
                        <b>{l.qty}</b>
                        <button
                          aria-label={"Increase " + l.name}
                          disabled={busy || l.qty >= 999}
                          onClick={() =>
                            add({
                              itemId: l.itemId,
                              name: l.name,
                              price: l.price,
                              variant: l.variant,
                              qty: 1,
                            })
                          }
                        >
                          <Plus />
                        </button>
                      </>
                    )}
                    <button
                      className="remove"
                      disabled={busy}
                      aria-label={"Remove " + (l.name || l.phrase)}
                      onClick={() =>
                        change(
                          draft.lines.filter((x) => !l.keys.includes(x.key)),
                        )
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              ))}
          {mic && (
            <div className="livebox" aria-label="Live voice draft">
              <small>
                <Mic size={13} /> Live entry
              </small>
              {live.length ? (
                groupOrderLines(live).map((l, i) => (
                  <div key={i}>
                    <b>
                      {l.qty ? l.qty + " × " : ""}
                      {l.name || l.phrase}
                    </b>
                    {l.variant && <span> · {l.variant}</span>}
                    {l.reason && <small>{l.reason}</small>}
                  </div>
                ))
              ) : (
                <span>Listening for items…</span>
              )}
            </div>
          )}
          {!table.bill &&
            !showingRounds &&
            !draft.lines.length &&
            !mic &&
            (scope === "round" || !saved.length) && (
              <div className="empty">
                <ReceiptText size={24} />
                <strong>This round is empty</strong>
                <span>Speak an order or choose a menu item.</span>
              </div>
            )}
          <div className="voice-actions">
            {lastBatch && !table.bill && (
              <button
                className="undo text"
                disabled={busy || mic}
                onClick={() => {
                  change(draft.lines.filter((l) => l.batch !== lastBatch));
                  setAnnounce("Voice entry removed.");
                }}
              >
                <Undo2 size={14} /> Undo last voice entry
              </button>
            )}
            {needsReview && !table.bill && (
              <button
                className="undo text"
                disabled={busy || mic}
                onClick={() => {
                  change(
                    draft.lines.map((line) => {
                      if (!line.reason || !line.phrase) return line;
                      const parsed = parseOrder(line.phrase, index);
                      return parsed.length === 1
                        ? { ...parsed[0], key: line.key, batch: line.batch }
                        : line;
                    }),
                  );
                  setAnnounce(
                    "Unclear entries checked against the menu. Review any remaining highlighted items.",
                  );
                }}
              >
                Recheck unclear items
              </button>
            )}
          </div>
          <div className="totals">
            <p>
              Saved rounds <span>{money(total(saved))}</span>
            </p>
            <p>
              {mic ? "This round · live estimate" : "This round"}{" "}
              <span>{money(total(known) + liveAmount)}</span>
            </p>
            <h3>
              Table total <span>{money(billTotal)}</span>
            </h3>
          </div>
          {!table.bill && (
            <div className="cart-actions">
              {stale && (
                <button
                  className="plain"
                  onClick={() => change(draft.lines, table.rounds.length)}
                >
                  Use draft for round {table.rounds.length + 1}
                </button>
              )}
              {changed && (
                <button className="plain" onClick={updatePrices}>
                  Use updated menu prices
                </button>
              )}
              <button
                className="primary"
                disabled={blocked || changed || !known.length}
                onClick={() => save()}
              >
                <Check size={16} /> Save to {tableName(table.number)}
              </button>
              <button
                className="plain"
                disabled={
                  blocked || changed || (!known.length && !saved.length)
                }
                onClick={() => setReview(true)}
              >
                <ReceiptText size={16} /> Generate bill
              </button>
            </div>
          )}
          {error && (
            <p className="warning" role="alert">
              {error}
            </p>
          )}
          <p className="confirmation" role="status">
            {announce}
          </p>
        </aside>
      </div>
      {edit && (
        <LineEditor
          menu={menu}
          entry={edit}
          close={() => setEdit(null)}
          onSave={(l) => {
            if (edit.key)
              change(
                draft.lines.map((x) =>
                  x.key === edit.key ? { ...l, key: x.key, batch: x.batch } : x,
                ),
              );
            else add(l);
            setEdit(null);
          }}
        />
      )}
      {review && (
        <Modal
          title={"Final bill · " + tableName(table.number)}
          close={() => setReview(false)}
        >
          {groupOrderLines([...saved, ...known]).map((line, i) => (
            <div className="line" key={i}>
              <span>
                {line.qty} × {line.name} {line.variant}
              </span>
              <b>{money(line.price * line.qty)}</b>
            </div>
          ))}
          <div className="line">
            <h3>Total</h3>
            <h3>{money(billTotal)}</h3>
          </div>
          <button className="primary wide" onClick={() => save(true, true)}>
            Create &amp; print bill
          </button>
          <button className="plain wide" onClick={() => save(true)}>
            Create bill <ArrowRight size={16} />
          </button>
        </Modal>
      )}
    </>
  );
}
