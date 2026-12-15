import React from "react";
import { Layers } from "lucide-react";
import { groupOrderLines, money, time, total } from "./common.jsx";

export default function AllRounds({ rounds, draftLines, onEditDraft }) {
  const entries = rounds.map((round, index) => ({
    ...round,
    number: round.position ?? index + 1,
    saved: true,
  }));
  if (draftLines.length) {
    entries.push({
      id: "current-draft",
      number: rounds.length + 1,
      lines: draftLines,
      saved: false,
    });
  }
  return (
    <section className="round-breakdown" aria-label="All rounds">
      {entries.length ? (
        entries.map((round) => {
          const needsReview = round.lines.some((line) => line.reason);
          return (
            <section
              className="round-card"
              key={round.id}
              aria-label={"Round " + round.number}
            >
              <header className="round-card-head">
                <h3>Round {round.number}</h3>
                <span className={round.saved ? "" : "round-pending"}>
                  {round.saved
                    ? round.created
                      ? time(round.created)
                      : "Saved"
                    : "Not saved"}
                </span>
              </header>
              <div className="round-card-items">
                {groupOrderLines(round.lines).map((line, index) => (
                  <div className="line" key={index}>
                    <div>
                      <strong>
                        {line.qty ? line.qty + " × " : ""}
                        {line.name || line.phrase}
                      </strong>
                      <small>
                        {line.reason ||
                          [line.variant, money(line.price) + " each"]
                            .filter(Boolean)
                            .join(" · ")}
                      </small>
                    </div>
                    {!line.reason && <b>{money(line.qty * line.price)}</b>}
                  </div>
                ))}
              </div>
              <footer className="round-card-total">
                <span>{needsReview ? "Confirmed items" : "Round total"}</span>
                <strong>
                  {money(total(round.lines.filter((line) => !line.reason)))}
                </strong>
              </footer>
              {!round.saved && (
                <button className="text round-edit" onClick={onEditDraft}>
                  Edit this round
                </button>
              )}
            </section>
          );
        })
      ) : (
        <div className="empty">
          <Layers size={24} />
          <strong>No rounds yet</strong>
          <span>Save the first round to see it here.</span>
        </div>
      )}
    </section>
  );
}
