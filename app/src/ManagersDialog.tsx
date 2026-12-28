// Managers for the clubs the Clubs list shows that have none, from its toolbar while its filter keeps to those. How well
// known the managers may be is asked; the app then proposes one without a club for each club (`appointments.rs` of the
// core), who can be left out or passed over for someone else. Nothing is written until the button in the foot: then they
// sign as one change, which one Undo takes back, and the dialog says at which clubs that went through.

import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toClubFilter, type ClubFilterFields } from "./ClubFilters";
import { appointManagers, planManagers, undoBatch } from "./editing";
import { RangeInputs } from "./FilterBar";
import { describeError, formatNumber, formatWage } from "./format";
import {
  backroomText,
  changesText,
  clubListText,
  managersText as text,
  massEditText,
  moveText,
  wageWithPeriod,
} from "./labels";
import type { ListState } from "./ListBrowser";
import { Problems } from "./MassEditDialog";
import { PLAN_DELAY } from "./moveTerms";
import { ClubLogo, NationFlag, PICTURE_SIZE, WithPicture } from "./Picture";
import { SkeletonRows } from "./Skeleton";
import type { Appointment, ClubFilter, ManagerRow, ManagersPlan, ManagersRequest, MassReport } from "./types";
import { useModal } from "./useModal";
import { askToLeave, EditorContext } from "./useProfileEditing";

const REPUTATION = { min: 0, max: 10_000 } as const;

/** What the list selected when the dialog was opened. */
interface Scope {
  query: string;
  filter: ClubFilter;
}

/** The toolbar's button, shown while the list keeps to the clubs without a manager and the game can be written to. */
export function ManagersButton({ fields, list }: { fields: ClubFilterFields; list: ListState }) {
  const { editable } = useContext(EditorContext);
  const [scope, setScope] = useState<Scope | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // Once the dialog is gone, focus goes back to the button that opened it.
  useEffect(() => {
    if (wasOpen.current && scope === null) {
      button.current?.focus();
    }
    wasOpen.current = scope !== null;
  }, [scope]);
  const filter = toClubFilter(fields);
  if (!editable || !filter?.noManager) {
    return null;
  }
  return (
    <>
      <button
        ref={button}
        type="button"
        className="mass-edit-toggle"
        aria-haspopup="dialog"
        // The total is null while the list is still asking for what it shows.
        disabled={!list.total}
        data-tip={text.buttonTitle}
        // The edits pending in the open profile are asked about first, as before a mass edit.
        onClick={() => askToLeave(() => setScope({ query: list.query, filter }))}
      >
        {text.button}
      </button>
      {scope && <ManagersDialog scope={scope} onClose={() => setScope(null)} />}
    </>
  );
}

/** What was typed for an end of the range: undefined for nothing, null for what is no reputation. */
function reputationOf(typed: string): number | undefined | null {
  const value = Number(typed.trim());
  if (typed.trim() === "") {
    return undefined;
  }
  return Number.isInteger(value) && value >= REPUTATION.min && value <= REPUTATION.max ? value : null;
}

/** A row whose manager can sign. */
type AbleRow = ManagerRow & { manager: NonNullable<ManagerRow["manager"]> };
const isAble = (row: ManagerRow): row is AbleRow => row.manager !== null && row.error === undefined;

function ManagersDialog({ scope, onClose }: { scope: Scope; onClose: () => void }) {
  const { onEdited } = useContext(EditorContext);
  const base = useId();
  const id = (part: string) => `${base}-${part}`;
  const dialog = useRef<HTMLDivElement>(null);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  // Those who stay where they are proposed, and those passed over there, since someone else was last asked for.
  const [asked, setAsked] = useState<{ keep: Appointment[]; without: Appointment[] }>({ keep: [], without: [] });
  // The plan with the request it answers; while that is another one, a new plan is on its way.
  const [found, setFound] = useState<{ request: ManagersRequest; plan: ManagersPlan } | null>(null);
  // The clubs left out.
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set());
  const [busy, setBusy] = useState<"sign" | "undo" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ report: MassReport; signed: AbleRow[] } | null>(null);
  const [undone, setUndone] = useState<{ count: number; problems: string[] } | null>(null);
  useModal(dialog, busy === null, onClose);

  const [least, most] = [reputationOf(min), reputationOf(max)];
  const request = useMemo<ManagersRequest | null>(
    () => (least === null || most === null ? null : { minReputation: least, maxReputation: most, ...asked }),
    [least, most, asked],
  );
  const finished = done !== null;

  // Planned again a moment after something changed; an answer to an older request is dropped.
  useEffect(() => {
    if (request === null || finished) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      planManagers(scope.query, scope.filter, request).then(
        (plan) => {
          if (!cancelled) {
            setFound({ request, plan });
            setError(null);
          }
        },
        (e) => !cancelled && setError(describeError(e)),
      );
    }, PLAN_DELAY);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scope, request, finished]);

  const plan = found?.plan;
  const waiting = found === null || found.request !== request;
  const able = plan?.rows.filter(isAble) ?? [];
  const picked = able.filter((row) => !skipped.has(row.club.uid));
  const wages = picked.reduce((sum, row) => sum + row.manager.wage, 0);

  // Another range starts afresh.
  const setRange = (set: (typed: string) => void) => (typed: string) => {
    set(typed);
    setAsked({ keep: [], without: [] });
  };
  const toggle = (club: number) =>
    setSkipped((now) => {
      const next = new Set(now);
      if (!next.delete(club)) {
        next.add(club);
      }
      return next;
    });
  // The other clubs keep the managers proposed for them.
  const another = (club: number, manager: number) =>
    setAsked(({ without }) => ({
      keep: (plan?.rows ?? []).flatMap((row) =>
        row.manager === null || row.club.uid === club ? [] : { club: row.club.uid, manager: row.manager.uid },
      ),
      without: [...without, { club, manager }],
    }));

  const sign = async () => {
    setBusy("sign");
    setError(null);
    try {
      const report = await appointManagers(
        picked.map(({ club, manager }) => ({ club: club.uid, manager: manager.uid, wage: manager.wage })),
      );
      const failed = new Set(report.failed.map(({ uid }) => uid));
      setDone({ report, signed: picked.filter(({ club }) => !failed.has(club.uid)) });
      onEdited();
    } catch (e) {
      setError(describeError(e));
    }
    setBusy(null);
  };
  const undo = async (batch: number) => {
    setBusy("undo");
    setError(null);
    try {
      const taken = await undoBatch(batch);
      setUndone({ count: taken.undone, problems: taken.failed.map((one) => describeError(one.error)) });
      onEdited();
    } catch (e) {
      setError(describeError(e));
    }
    setBusy(null);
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
        className="modal backroom-dialog managers-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id("title")}
        aria-busy={busy !== null || undefined}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id={id("title")}>{text.title}</h2>
          {plan !== undefined && plan.total > plan.rows.length && (
            <p className="move-player">{text.most(plan.rows.length, plan.total)}</p>
          )}
        </header>

        {done === null ? (
          <div className="modal-body">
            <fieldset className="filter-fields managers-range" disabled={busy !== null}>
              <RangeInputs
                label={text.reputation}
                title={clubListText.filters.reputationTitle}
                limits={REPUTATION}
                minAria={clubListText.filters.minReputation}
                maxAria={clubListText.filters.maxReputation}
                min={{ value: min, onChange: setRange(setMin) }}
                max={{ value: max, onChange: setRange(setMax) }}
              />
              {asked.without.length > 0 && (
                <button type="button" data-tip={text.againTitle} onClick={() => setAsked({ keep: [], without: [] })}>
                  {text.again}
                </button>
              )}
            </fieldset>
            {request === null && <p className="move-note invalid">{text.invalid}</p>}

            {plan === undefined ? (
              error === null && (
                <>
                  <SkeletonRows rows={8} columns={4} />
                  <p className="sr-only" role="status">
                    {text.finding}
                  </p>
                </>
              )
            ) : plan.rows.length === 0 ? (
              <p className="empty">{text.none}</p>
            ) : (
              <div className={waiting ? "several-plan waiting" : "several-plan"} aria-busy={waiting || undefined}>
                <div className="mass-table-wrap" role="region" aria-label={text.title} tabIndex={0}>
                  <table className="grid mass-grid backroom-grid">
                    <thead>
                      <tr>
                        <th className="backroom-tick">
                          <input
                            type="checkbox"
                            aria-label={text.pickAll}
                            checked={able.length > 0 && picked.length === able.length}
                            ref={(box) => {
                              if (box) {
                                box.indeterminate = picked.length > 0 && picked.length < able.length;
                              }
                            }}
                            disabled={busy !== null || able.length === 0}
                            onChange={() =>
                              setSkipped(new Set(picked.length === able.length ? able.map((row) => row.club.uid) : []))
                            }
                          />
                        </th>
                        <th>{text.columns.club}</th>
                        <th>{text.columns.manager}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {plan.rows.map((row) => {
                        const { club, manager } = row;
                        const signs = isAble(row) && !skipped.has(club.uid);
                        return (
                          <tr key={club.uid} data-uid={club.uid} data-picked={signs}>
                            <td className="backroom-tick">
                              {isAble(row) && (
                                <input
                                  type="checkbox"
                                  checked={signs}
                                  disabled={busy !== null}
                                  aria-label={text.pick(row.manager.name, club.name)}
                                  onChange={() => toggle(club.uid)}
                                />
                              )}
                            </td>
                            <td>
                              <span className="backroom-pick">
                                <WithPicture
                                  inline
                                  picture={<ClubLogo uid={club.uid} name={club.name} size={PICTURE_SIZE.textLogo} />}
                                >
                                  {club.name}
                                </WithPicture>
                                <span className="backroom-figures">
                                  <span className="muted">
                                    {[club.reputation !== null && formatNumber(club.reputation), club.nation]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </span>
                                  {club.women && <span className="tag women">{clubListText.women}</span>}
                                </span>
                              </span>
                            </td>
                            <td>
                              {manager === null ? <span className="muted">{text.nobody}</span> : <Proposed row={row} />}
                            </td>
                            <td className="backroom-another">
                              {manager !== null && (
                                <button
                                  type="button"
                                  disabled={busy !== null || waiting}
                                  data-tip={backroomText.anotherTitle(manager.name)}
                                  onClick={() => another(club.uid, manager.uid)}
                                >
                                  {backroomText.another}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <p className="move-note">{text.hint}</p>
            <p className="move-note">{text.unknown}</p>
          </div>
        ) : (
          <div className="modal-body" role="status" tabIndex={0}>
            {undone === null ? (
              <>
                <p>{text.done(done.report.applied)}</p>
                <ul className="move-facts">
                  {done.signed.map(({ club, manager }) => (
                    <li key={club.uid}>{`${club.name}: ${manager.name}`}</li>
                  ))}
                </ul>
                <Problems lines={done.report.failed.map((one) => `${one.name}: ${describeError(one.error)}`)} />
              </>
            ) : (
              <>
                <p>{massEditText.undone(undone.count)}</p>
                <Problems lines={undone.problems} />
              </>
            )}
          </div>
        )}

        {error !== null && (
          <div className="banner move-error" role="alert">
            {error}
          </div>
        )}

        <footer className="modal-foot">
          <span className="move-foot-note" role="status">
            {!finished && picked.length > 0 && text.wages(wageWithPeriod(formatWage(wages)))}
          </span>
          {done !== null && done.report.applied > 0 && undone === null && (
            <button type="button" disabled={busy !== null} onClick={() => void undo(done.report.batch)}>
              {busy === "undo" ? massEditText.undoing : changesText.undo}
            </button>
          )}
          {!finished && (
            <button
              type="button"
              className="primary"
              disabled={busy !== null || waiting || picked.length === 0}
              onClick={() => void sign()}
            >
              {busy === "sign" ? text.signing : text.sign(picked.length)}
            </button>
          )}
          <button type="button" disabled={busy !== null} onClick={onClose}>
            {finished ? massEditText.close : moveText.cancel}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** Who is proposed for a club: name and age, reputation, what speaks for the match and the wage, or why it cannot be. */
function Proposed({ row: { manager, error } }: { row: ManagerRow }) {
  if (manager === null) {
    return null;
  }
  const tie = manager.sameNation ? text.sameNation : manager.knows > 0 ? text.knows(manager.knows) : null;
  return (
    <span className="backroom-pick">
      <span data-mini={`staff:${manager.uid}`}>
        <WithPicture inline picture={<NationFlag uid={manager.nationUid} />}>
          {manager.name}
        </WithPicture>
        {manager.age !== null && <span className="muted">{` ${manager.age}`}</span>}
      </span>
      <span className="backroom-figures">
        <span className="muted">
          {error === undefined
            ? [formatNumber(manager.reputation), tie, wageWithPeriod(formatWage(manager.wage))]
                .filter(Boolean)
                .join(" · ")
            : describeError(error)}
        </span>
      </span>
    </span>
  );
}
