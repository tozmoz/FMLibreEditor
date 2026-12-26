// Freeze by attribute: a rule for single values of a player, a member of staff, or every player of a team (see
// `freezer.rs`), for good or until a day of the game. For one person, the rules he has now are listed under the form.

import { useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import {
  attributeRules,
  dateFromNumber,
  isoFromNumber,
  numberFromDate,
  numberFromIso,
  setAttributeRules,
} from "./editing";
import { fieldTable } from "./fieldTables";
import { ruleText, untilText } from "./freezeRules";
import { describeError } from "./format";
import { fieldLabel, freezerText as text, profileText } from "./labels";
import { FEET, GOALKEEPING, HIDDEN, MENTAL, PHYSICAL, TECHNICAL } from "./playerAttributes";
import { refusalLines } from "./refusals";
import * as staffGroups from "./staffAttributes";
import type { EditField, RuleHold, RuleRow } from "./types";
import { useModal } from "./useModal";
import { EditorContext } from "./useProfileEditing";

type RuleKind = "keep" | "exact" | "least" | "most" | "between";

const RULE_KINDS: readonly RuleKind[] = ["keep", "exact", "least", "most", "between"];
const ABILITIES: readonly string[] = ["current_ability", "potential_ability"];

interface Group {
  key: string;
  title: string;
  fields: string[];
  /** Whether the whole group can be added at once. */
  whole?: boolean;
}

/** The values a rule can hold, grouped as the profile groups them. */
function groupsFor(entity: "player" | "staff", goalkeeper: boolean | undefined, table: EditField[]): Group[] {
  const attributes = (keys: readonly string[]) => keys.map((key) => `attribute.${key}`);
  const abilities: Group = { key: "abilities", title: text.abilities, fields: [...ABILITIES] };
  const groups: Group[] =
    entity === "staff"
      ? [
          { key: "coaching", title: profileText.coaching, fields: attributes(staffGroups.COACHING), whole: true },
          { key: "mental", title: profileText.mental, fields: attributes(staffGroups.MENTAL), whole: true },
          { key: "medical", title: profileText.medical, fields: attributes(staffGroups.MEDICAL), whole: true },
          { key: "knowledge", title: profileText.knowledge, fields: attributes(staffGroups.KNOWLEDGE), whole: true },
          abilities,
        ]
      : [
          // A team has both kinds of player: it is offered both groups.
          ...(goalkeeper === true
            ? []
            : [{ key: "technical", title: profileText.technical, fields: attributes(TECHNICAL), whole: true }]),
          ...(goalkeeper === false
            ? []
            : [{ key: "goalkeeping", title: profileText.goalkeeping, fields: attributes(GOALKEEPING), whole: true }]),
          { key: "mental", title: profileText.mental, fields: attributes(MENTAL), whole: true },
          { key: "physical", title: profileText.physical, fields: attributes(PHYSICAL), whole: true },
          { key: "hidden", title: profileText.hidden, fields: attributes(HIDDEN) },
          { key: "feet", title: profileText.feet, fields: attributes(FEET) },
          abilities,
          {
            key: "positions",
            title: profileText.positions,
            fields: table.map((field) => field.key).filter((key) => key.startsWith("position.")),
          },
        ];
  const known = new Set(table.map((field) => field.key));
  return groups.map((group) => ({ ...group, fields: group.fields.filter((key) => known.has(key)) }));
}

interface FreezeRulesDialogProps {
  entity: "player" | "staff";
  /** Whom the rules are for: one from a profile, a team from a squad. */
  people: readonly { uid: number; name: string }[];
  /** His name, or the team's with its count of players. */
  subject: string;
  /** For a player of a profile: whether he is a goalkeeper. */
  goalkeeper?: boolean;
  onClose: () => void;
  /** Opens the list of all freezes, once this dialog is closed. */
  onAll?: () => void;
}

export function FreezeRulesDialog({ entity, people, subject, goalkeeper, onClose, onAll }: FreezeRulesDialogProps) {
  const base = useId();
  const id = (part: string) => `${base}-${part}`;
  const dialog = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  // Where focus goes after a chip is taken away with its button.
  const focusAt = useRef<number | null>(null);
  const alive = useRef(true);
  const { editable, readOnlyNote, gameDate, onEdited } = useContext(EditorContext);
  const one = people.length === 1 ? people[0] : null;
  const uid = one?.uid;

  const [table, setTable] = useState<EditField[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [kind, setKind] = useState<RuleKind>("keep");
  const [leastText, setLeast] = useState("");
  const [mostText, setMost] = useState("");
  const [ends, setEnds] = useState(false);
  const [day, setDay] = useState("");
  const [rules, setRules] = useState<RuleRow[] | null>(null);
  const [reading, setReading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ message: string; problems: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useModal(dialog, !busy, onClose);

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

  // A button that was disabled meanwhile, or went, has lost focus: it comes back to the dialog.
  useEffect(() => {
    if (!busy && (document.activeElement === document.body || document.activeElement === null)) {
      dialog.current?.focus();
    }
  }, [busy, rules]);

  useEffect(() => {
    let current = true;
    fieldTable(entity).then(
      (read) => current && setTable(read),
      (e) => current && setError(describeError(e)),
    );
    return () => {
      current = false;
    };
  }, [entity]);

  useEffect(() => {
    if (uid === undefined) {
      return;
    }
    let current = true;
    attributeRules(entity, uid).then(
      (read) => current && setRules(read),
      (e) => current && setError(describeError(e)),
    );
    return () => {
      current = false;
    };
  }, [entity, uid, reading]);

  useEffect(() => {
    const at = focusAt.current;
    if (at === null) {
      return;
    }
    focusAt.current = null;
    const buttons = chips.current?.querySelectorAll<HTMLElement>("button");
    (buttons?.[Math.min(at, buttons.length - 1)] ?? chips.current?.querySelector("select"))?.focus();
  }, [chosen.length]);

  const groups = groupsFor(entity, goalkeeper, table);
  const label = (key: string) => fieldLabel(entity, key);
  // A value two groups have (a keeper's passing) is offered once.
  const offered = new Set<string>(chosen);
  const options = groups.map((group) => {
    const fields = group.fields.filter((key) => !offered.has(key));
    fields.forEach((key) => offered.add(key));
    return { ...group, left: fields };
  });
  const wholes = groups.filter((group) => group.whole && group.fields.some((key) => !chosen.includes(key)));

  const add = (value: string) => {
    const [what, key] = value.split(":");
    const fields = what === "group" ? (groups.find((group) => group.key === key)?.fields ?? []) : [key];
    setChosen((now) => [...now, ...fields.filter((field) => !now.includes(field))]);
  };

  const top = chosen.length > 0 && chosen.every((key) => ABILITIES.includes(key)) ? 200 : 20;
  const limit = (typed: string) => {
    const value = Number(typed);
    return typed.trim() !== "" && Number.isInteger(value) && value >= 1 && value <= top ? value : null;
  };
  const least = kind === "least" || kind === "between" ? limit(leastText) : null;
  const most = kind === "most" || kind === "between" ? limit(mostText) : null;
  const limits = kind !== "keep" && kind !== "exact";
  const limitsMissing =
    ((kind === "least" || kind === "between") && least === null) ||
    ((kind === "most" || kind === "between") && most === null) ||
    (least !== null && most !== null && least > most);
  const hold: RuleHold = kind === "keep" || kind === "exact" ? { kind } : { kind: "limits", least, most };
  const until = ends ? numberFromIso(day) : null;
  const ready = chosen.length > 0 && !limitsMissing && (!ends || until !== null);
  const note = kind === "keep" ? text.notes.keep : kind === "exact" ? text.notes.exact : text.notes.limits;

  const run = async (task: () => Promise<{ message: string; problems: string[] }>) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const done = await task();
      // What is held changed: the profile and the lists read it again.
      onEdited();
      if (alive.current) {
        setResult(done);
        setReading((n) => n + 1);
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

  const uids = people.map((person) => person.uid);

  const freeze = () =>
    void run(async () => {
      const done = await setAttributeRules(
        entity,
        uids,
        chosen,
        hold,
        until === null ? null : dateFromNumber(until),
      );
      const problems = refusalLines(done.failed);
      const message = one ? text.frozenValues(done.changed > 0 ? chosen.length : 0) : text.frozenFor(done.changed);
      if (alive.current) {
        setChosen([]);
      }
      return { message, problems };
    });

  const takeOff = () =>
    void run(async () => {
      const done = await setAttributeRules(entity, uids, chosen, null, null);
      if (alive.current) {
        setChosen([]);
      }
      return { message: text.takenOff(done.changed), problems: refusalLines(done.failed) };
    });

  const remove = (field: string) =>
    void run(async () => {
      await setAttributeRules(entity, uids, [field], null, null);
      return { message: text.removed(label(field)), problems: [] };
    });

  const number = (name: "least" | "most", typed: string, value: number | null, set: (text: string) => void) => (
    <input
      type="number"
      name={name}
      min={1}
      max={top}
      value={typed}
      aria-label={name === "least" ? text.leastInput : text.mostInput}
      aria-invalid={(typed !== "" && value === null) || undefined}
      onChange={(e) => set(e.currentTarget.value)}
    />
  );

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
        className="modal mass-dialog recipe-dialog freeze-rules-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id("title")}
        aria-describedby={id("subject")}
        aria-busy={busy || undefined}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id={id("title")}>{text.title}</h2>
          <p id={id("subject")} className="mass-scope">
            {subject}
          </p>
        </header>

        <div className="modal-body">
          <fieldset className="mass-fields shape-fields" disabled={busy || !editable}>
            <div ref={chips} className="build-chosen freeze-values" role="group" aria-label={text.values}>
              <span className="build-chosen-title">{text.values}</span>
              {chosen.length > 0 && (
                <ul className="compare-chips">
                  {chosen.map((key, at) => (
                    <li key={key} className="compare-chip" data-field={key}>
                      <span className="compare-chip-name">{label(key)}</span>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={text.remove(label(key))}
                        onClick={() => {
                          focusAt.current = at;
                          setChosen(chosen.filter((other) => other !== key));
                        }}
                      >
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="m5 5 10 10M15 5 5 15" />
                        </svg>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <select
                name="value"
                aria-label={text.values}
                value=""
                // An arrow on a closed select picks at once, and adds: it opens the list instead.
                onKeyDown={(e) => {
                  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !e.altKey) {
                    e.preventDefault();
                    e.currentTarget.showPicker?.();
                  }
                }}
                onChange={(e) => add(e.currentTarget.value)}
              >
                <option value="" disabled>
                  {text.add}
                </option>
                {wholes.length > 0 && (
                  <optgroup label={text.wholeGroups}>
                    {wholes.map((group) => (
                      <option key={group.key} value={`group:${group.key}`}>
                        {group.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                {options
                  .filter((group) => group.left.length > 0)
                  .map((group) => (
                    <optgroup key={group.key} label={group.title}>
                      {group.left.map((key) => (
                        <option key={key} value={`field:${key}`}>
                          {label(key)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
              </select>
            </div>

            <div className="freeze-rule-line">
              <label htmlFor={id("rule")}>{text.rule}</label>
              <select
                id={id("rule")}
                name="rule"
                value={kind}
                data-tip={note}
                onChange={(e) => setKind(e.currentTarget.value as RuleKind)}
              >
                {RULE_KINDS.map((key) => (
                  <option key={key} value={key}>
                    {text.rules[key]}
                  </option>
                ))}
              </select>
              {limits && kind !== "most" && number("least", leastText, limit(leastText), setLeast)}
              {limits && kind !== "least" && number("most", mostText, limit(mostText), setMost)}
            </div>

            <div className="freeze-rule-line">
              <label htmlFor={id("until")}>{text.until}</label>
              <select
                id={id("until")}
                name="until"
                value={ends ? "day" : "none"}
                onChange={(e) => setEnds(e.currentTarget.value === "day")}
              >
                <option value="none">{text.noEnd}</option>
                <option value="day">{text.aDay}</option>
              </select>
              {ends && (
                <input
                  type="date"
                  className="mass-input"
                  name="day"
                  min={gameDate ? isoFromNumber(numberFromDate(gameDate)) : undefined}
                  value={day}
                  aria-label={text.lastDay}
                  onChange={(e) => setDay(e.currentTarget.value)}
                />
              )}
            </div>
          </fieldset>

          {one &&
            rules !== null &&
            (rules.length === 0 ? (
              <p className="muted freeze-none">{text.none}</p>
            ) : (
              <div className="mass-table-wrap" role="region" aria-label={text.table} tabIndex={0}>
                <table className="grid mass-grid freeze-rules">
                  <thead>
                    <tr>
                      <th>{text.value}</th>
                      <th>{text.rule}</th>
                      <th>{text.until}</th>
                      <th>
                        <span className="sr-only">{text.takeOff}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((rule) => (
                      <tr key={rule.field} data-field={rule.field} className={rule.ended ? "ended" : undefined}>
                        <td>{label(rule.field)}</td>
                        <td>{ruleText(rule)}</td>
                        <td>{untilText(rule) ?? text.noEnd}</td>
                        <td className="freeze-remove">
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={text.removeRule(label(rule.field))}
                            disabled={busy || !editable}
                            onClick={() => remove(rule.field)}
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
            ))}
        </div>

        <div className="mass-result" role="status" aria-live="polite">
          {result !== null && (
            <>
              <p>{result.message}</p>
              {result.problems.length > 0 && (
                <ul className="edit-problems mass-problems">
                  {result.problems.map((line, index) => (
                    <li key={index}>{line}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
        {error !== null && (
          <div className="banner mass-error" role="alert">
            {error}
          </div>
        )}

        <footer className="modal-foot">
          <span className="mass-foot-note">{editable ? text.hint : readOnlyNote}</span>
          {onAll && (
            <button
              type="button"
              className="link-button freeze-all"
              disabled={busy}
              onClick={() => {
                // Closed first, so that the list takes over from what opened this dialog.
                flushSync(onClose);
                onAll();
              }}
            >
              {text.all}
            </button>
          )}
          <button type="button" className="primary freeze-apply" disabled={!ready || busy || !editable} onClick={freeze}>
            {text.freeze}
          </button>
          {!one && (
            <button
              type="button"
              className="freeze-take-off"
              disabled={chosen.length === 0 || busy || !editable}
              onClick={takeOff}
            >
              {text.takeOff}
            </button>
          )}
          <button type="button" className="mass-close" disabled={busy} onClick={onClose}>
            {text.close}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** By attribute…: the link beside a box that freezes attributes, and the dialog it opens. */
export function FreezeRulesButton({
  disabled,
  note,
  ...dialog
}: Omit<FreezeRulesDialogProps, "onClose" | "onAll"> & {
  disabled: boolean;
  /** The hover text. */
  note: string;
}) {
  const { openFreezes } = useContext(EditorContext);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="link-button freeze-by-attribute"
        aria-haspopup="dialog"
        disabled={disabled}
        data-tip={note}
        onClick={() => setOpen(true)}
      >
        {text.byAttribute}
      </button>
      {open && <FreezeRulesDialog {...dialog} onClose={() => setOpen(false)} onAll={openFreezes} />}
    </>
  );
}
