// Everything frozen in the career, in one list: single values held by rules, and what is frozen as a whole (see
// `freezer.rs`). Each row lets go of itself; Unfreeze all lets go of the rows on show, after asking.

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { paceLabel } from "./DevelopmentSpeed";
import { freezes, unfreeze } from "./editing";
import { describeError, formatMoney } from "./format";
import { ruleText, untilText } from "./freezeRules";
import { fieldLabel, freezerText as text, recipeText } from "./labels";
import type { FreezeRow, HeldKind } from "./types";
import { useModal } from "./useModal";

const KINDS: readonly HeldKind[] = ["rules", "attributes", "fitness", "positions", "money", "development"];

/** The values of a rules row, one line for those that share a rule and a day. */
function ruleLines({ entity, rules }: FreezeRow): { line: string; ended: boolean }[] {
  const lines = new Map<string, { names: string[]; said: string; ended: boolean }>();
  for (const rule of rules) {
    const said = [ruleText(rule), untilText(rule)].filter(Boolean).join(", ");
    const line = lines.get(said) ?? { names: [], said, ended: rule.ended };
    line.names.push(fieldLabel(entity, rule.field));
    lines.set(said, line);
  }
  return [...lines.values()].map(({ names, said, ended }) => ({ line: text.heldValues(names.join(", "), said), ended }));
}

function Held({ row }: { row: FreezeRow }) {
  if (row.kind === "rules") {
    return (
      <>
        {ruleLines(row).map(({ line, ended }) => (
          <span key={line} className={ended ? "freeze-line-held muted" : "freeze-line-held"}>
            {line}
          </span>
        ))}
      </>
    );
  }
  switch (row.kind) {
    case "money":
      return <>{text.balance(formatMoney(row.balance ?? 0))}</>;
    case "development":
      return <>{text.paced(paceLabel(row.perMonth ?? 0))}</>;
    default:
      return <>{text.kinds[row.kind]}</>;
  }
}

interface FreezesDialogProps {
  /** Opens the profile of a row's person or club, once this dialog is closed. */
  onOpen: (row: FreezeRow) => void;
  /** Opens Freeze by attribute for the person of a rules row. */
  onEdit: (row: FreezeRow) => void;
  /** Called after something was let go of: the career's counts changed, and the lists read the game again. */
  onChanged: () => void;
  onClose: () => void;
}

export function FreezesDialog({ onOpen, onEdit, onChanged, onClose }: FreezesDialogProps) {
  const base = useId();
  const id = (part: string) => `${base}-${part}`;
  const dialog = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const alive = useRef(true);
  const [rows, setRows] = useState<FreezeRow[] | null>(null);
  const [filter, setFilter] = useState("");
  const [kind, setKind] = useState<HeldKind | "">("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // While Unfreeze all asks, Escape takes the question back and leaves the list.
  useModal(dialog, !busy, asking ? () => setAsking(false) : onClose);

  // Focus comes to the dialog, and goes back to what had it once it closes.
  useEffect(() => {
    alive.current = true;
    const before = document.activeElement;
    dialog.current?.focus();
    return () => {
      alive.current = false;
      if (before instanceof HTMLElement && before.isConnected) {
        before.focus();
      }
    };
  }, []);

  useEffect(() => {
    let current = true;
    freezes().then(
      (read) => current && setRows(read),
      (e) => current && setError(describeError(e)),
    );
    return () => {
      current = false;
    };
  }, []);

  // A question starts on its safe answer; a button that went takes focus with it, which comes back to the dialog.
  useEffect(() => {
    if (asking) {
      cancel.current?.focus();
    } else if (!busy && (document.activeElement === document.body || document.activeElement === null)) {
      dialog.current?.focus();
    }
  }, [asking, busy, rows]);

  const present = KINDS.filter((key) => rows?.some((row) => row.kind === key));
  // A kind whose last row went is not offered any more: all are shown.
  const chosen = kind !== "" && present.includes(kind) ? kind : "";
  const typed = filter.trim().toLocaleLowerCase();
  const shown = (rows ?? []).filter(
    (row) =>
      (chosen === "" || row.kind === chosen) &&
      (typed === "" || `${row.name} ${row.club ?? ""}`.toLocaleLowerCase().includes(typed)),
  );
  const total = rows?.length ?? 0;
  const filtered = typed !== "" || chosen !== "";

  const letGo = async (which: FreezeRow[]) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setAsking(false);
    setError(null);
    try {
      const count = await unfreeze(which.map(({ kind, entity, uid }) => ({ kind, entity, uid })));
      onChanged();
      const read = await freezes();
      if (alive.current) {
        setDone(text.unfroze(count));
        setRows(read);
      }
    } catch (e) {
      if (alive.current) {
        setError(describeError(e));
      }
    } finally {
      if (alive.current) {
        setBusy(false);
      }
    }
  };

  return createPortal(
    // A click beside the dialog does nothing, and keeps focus where it is.
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault();
        }
      }}
    >
      <div
        ref={dialog}
        className="modal mass-dialog freezes-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id("title")}
        aria-describedby={id("note")}
        aria-busy={busy || undefined}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id={id("title")}>{text.listTitle}</h2>
          <p id={id("note")} className="mass-scope-note">
            {text.listNote}
          </p>
        </header>

        <div className="modal-body">
          {total > 0 && (
            <div className="freezes-filters shape-fields">
              <input
                type="search"
                name="filter"
                className="mass-input"
                placeholder={text.filter}
                aria-label={text.filter}
                value={filter}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => setFilter(e.currentTarget.value)}
              />
              <select
                name="kind"
                aria-label={text.kindLabel}
                value={chosen}
                onChange={(e) => setKind(e.currentTarget.value as HeldKind | "")}
              >
                <option value="">{text.allKinds}</option>
                {present.map((key) => (
                  <option key={key} value={key}>
                    {key === "rules" ? text.byAttributeKind : text.kinds[key]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {rows !== null && total === 0 && <p className="muted freeze-none">{text.empty}</p>}
          {total > 0 && shown.length === 0 && <p className="muted freeze-none">{text.noMatch}</p>}
          {shown.length > 0 && (
            <div className="mass-table-wrap" role="region" aria-label={text.listTitle} tabIndex={0}>
              <table className="grid mass-grid freezes-grid">
                <thead>
                  <tr>
                    <th>{text.name}</th>
                    <th>{text.held}</th>
                    <th>
                      <span className="sr-only">{text.unfreezeColumn}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((row) => (
                    <tr key={`${row.kind}:${row.entity}:${row.uid}`} data-kind={row.kind} data-uid={row.uid}>
                      <td>
                        <button type="button" className="link-button freeze-name" onClick={() => onOpen(row)}>
                          {row.name}
                        </button>
                        {row.club !== null && <span className="muted"> {row.club}</span>}
                      </td>
                      <td className="freeze-held">
                        <Held row={row} />
                      </td>
                      <td className="freeze-remove">
                        {row.kind === "rules" && (
                          <button
                            type="button"
                            className="link-button freeze-edit"
                            aria-label={text.editName(row.name)}
                            disabled={busy}
                            onClick={() => onEdit(row)}
                          >
                            {text.edit}
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={text.unfreeze(row.name)}
                          disabled={busy}
                          onClick={() => void letGo([row])}
                        >
                          <svg viewBox="0 0 20 20" aria-hidden="true">
                            <path d="m5 5 10 10M15 5 5 15" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mass-result" role="status" aria-live="polite">
          {done !== null && <p>{done}</p>}
        </div>
        {error !== null && (
          <div className="banner mass-error" role="alert">
            {error}
          </div>
        )}

        <footer className="modal-foot">
          <span className="mass-foot-note freeze-count-note">
            {asking
              ? text.confirm(shown.length)
              : total === 0
                ? ""
                : filtered
                  ? text.shownOf(shown.length, total)
                  : text.count(total)}
          </span>
          {asking ? (
            <>
              <button type="button" className="destroy freeze-confirm" onClick={() => void letGo(shown)}>
                {filtered ? text.unfreezeShown(shown.length) : text.unfreezeAll}
              </button>
              <button ref={cancel} type="button" className="freeze-cancel" onClick={() => setAsking(false)}>
                {recipeText.cancel}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="freeze-unfreeze-all"
                disabled={busy || shown.length === 0}
                onClick={() => setAsking(true)}
              >
                {filtered ? text.unfreezeShown(shown.length) : text.unfreezeAll}
              </button>
              <button type="button" className="mass-close" disabled={busy} onClick={onClose}>
                {text.close}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
