// Mass editing: the button in the toolbar of a list, and the dialog it opens (from a row's menu too). The dialog changes
// one or more fields of the rows picked in the list, of those in view, or of everything the list's search and filters
// select, or of a club's whole staff from its Staff tab: it previews exactly what would be written, applies it, and can
// undo it.

import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChangesForm, freshRow, StartFrom, useStarts } from "./ChangesForm";
import { valueText } from "./editDraft";
import {
  applyMassEdit,
  changeLog,
  isStoredFiner,
  keepTemplate,
  planMassEdit,
  shownValue,
  undoBatch,
} from "./editing";
import { fieldTable } from "./fieldTables";
import { describeError, formatDate, formatNumber } from "./format";
import {
  changesText,
  fieldLabel,
  massEditText as text,
  profileText,
  templateText,
  valueChange,
} from "./labels";
import type { ListState } from "./ListBrowser";
import {
  draftOf,
  EMPTY_DRAFT,
  MASS_LIMIT,
  templateOf,
  undoFailureLines,
  type TemplateDraft,
} from "./massDraft";
import type { EditField, Entity, LoggedChange, MassFilters, MassPreview, MassReport, Template } from "./types";
import { useModal } from "./useModal";
import { askToLeave, EditorContext } from "./useProfileEditing";

/** What a mass edit applies to: the list as it was when the dialog opened, or a club's staff. */
export interface MassScope {
  /** The list's search text. */
  query: string;
  /** The list's filter, as the list sends it to its search. */
  filters: MassFilters;
  /**
   * How many the search and the filters select, and how many of them can be seen: all of a list's, which loads the
   * rows it is scrolled to, so the note that every match is changed is only for fewer.
   */
  total: number;
  shown: number;
  /**
   * The club whose staff it is, from its Staff tab (`filters` has its UID): the dialog names the club instead of the
   * list's search and filters.
   */
  club?: string;
  /** The team whose players it is, from its squad's menu (`picked` has their UIDs): the dialog names it. */
  team?: string;
  /**
   * The UIDs of the rows picked in the list, or of those its row menu was opened for: while there are some, the dialog
   * offers them, and opens for them.
   */
  picked?: readonly number[];
  /**
   * The UIDs of the rows in view in the list, which the dialog offers too. Without them (a club's staff) the dialog is
   * for everyone `query` and `filters` select, and offers no choice.
   */
  inView?: readonly number[];
}

/** Whom a mass edit of a list is for: the rows picked, the rows in view, or every row the search and filters select. */
type MassTarget = "picked" | "view" | "all";

interface MassEditButtonProps {
  entity: Entity;
  /** The filter of the list as it sends it to its search: `{ playerFilter }`, `{ staffFilter }` or `{ clubFilter }`. */
  filters: MassFilters;
  /** The search text and the total of the list, from its toolbar. */
  list: ListState;
}

/**
 * The Mass edit button of a list's toolbar, and the dialog it opens (nothing while the game cannot be written to). The
 * dialog applies to what the list selects when it is opened; the list cannot change while the dialog is up. Edits
 * pending in the open profile are asked about before the dialog opens (see `askToLeave`).
 */
export function MassEditButton({ entity, filters, list }: MassEditButtonProps) {
  const { editable } = useContext(EditorContext);
  const [scope, setScope] = useState<MassScope | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // What the list and the filters are now, for the Mass edit a row's menu asks for (below).
  const latest = useRef({ list, filters, editable });
  useLayoutEffect(() => {
    latest.current = { list, filters, editable };
  });

  // The Mass edit… of a row's menu: the dialog opens for the rows the menu was for, as the button opens it.
  const asked = list.massAsk;
  useEffect(() => {
    const { list: now, filters: filter, editable: canWrite } = latest.current;
    if (asked === null || !canWrite) {
      return;
    }
    const total = now.total ?? now.shown;
    askToLeave(() =>
      setScope({ query: now.query, filters: filter, total, shown: now.shown, picked: asked.uids, inView: now.inView }),
    );
  }, [asked]);

  // Once the dialog is gone, focus goes back to the button that opened it. Doing it earlier, with the dialog still
  // up, would only make the dialog take focus back.
  useEffect(() => {
    if (wasOpen.current && scope === null) {
      button.current?.focus();
    }
    wasOpen.current = scope !== null;
  }, [scope]);

  if (!editable) {
    return null;
  }
  // The total is null while the list is still asking for the search and filters it shows.
  const { total } = list;
  const open = () => {
    if (total !== null) {
      // A mass edit would write under the edits pending in the open profile, which were read before it: the profile
      // asks first, and the dialog opens only if they are discarded.
      askToLeave(() =>
        setScope({ query: list.query, filters, total, shown: list.shown, picked: list.picked, inView: list.inView }),
      );
    }
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className="mass-edit-toggle"
        aria-haspopup="dialog"
        disabled={total === null}
        data-tip={text.buttonTitle}
        onClick={open}
      >
        {text.button}
      </button>
      {scope && <MassEditDialog entity={entity} scope={scope} onClose={() => setScope(null)} />}
    </>
  );
}

/** What a call is under way for, while one is. */
type Busy = "preview" | "apply" | "undo";

/** What the dialog says about the undo: how many changes were taken back, and the ones that could not be. */
interface UndoOutcome {
  undone: number;
  problems: string[];
}

/** The preview of the rows as they were when Preview was pressed, with what they were (`key`, see `draftKey`). */
interface Previewed {
  data: MassPreview;
  key: string;
  /** Whether it had conditions: the summary then says how many meet them. */
  conditional: boolean;
}

export function MassEditDialog({ entity, scope, onClose }: { entity: Entity; scope: MassScope; onClose: () => void }) {
  const { onEdited } = useContext(EditorContext);
  const titleId = useId();
  const scopeId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const running = useRef(false);
  // Whether the first row's field select is still to take focus, once it is on screen.
  const focusFirst = useRef(false);

  const [fields, setFields] = useState<EditField[] | null>(null);
  const [fieldsError, setFieldsError] = useState<string | null>(null);
  const [draft, setDraft] = useState<TemplateDraft>(EMPTY_DRAFT);
  const starts = useStarts(entity);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [preview, setPreview] = useState<Previewed | null>(null);
  const [report, setReport] = useState<MassReport | null>(null);
  const [undone, setUndone] = useState<UndoOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Whom it is for: the rows picked while there are some, else every row the search and the filters select.
  const [target, setTarget] = useState<MassTarget>(scope.picked?.length ? "picked" : "all");
  const targetUids = target === "picked" ? scope.picked : target === "view" ? scope.inView : undefined;
  const count = targetUids?.length ?? scope.total;

  // Nothing to change, or more than one mass edit takes: the dialog only says so.
  const blocked = count === 0 || count > MASS_LIMIT;
  const applied = report !== null;
  const byKey = useMemo(() => new Map((fields ?? []).map((field) => [field.key, field] as const)), [fields]);

  useModal(dialog, busy === null, onClose);

  useEffect(() => {
    alive.current = true;
    dialog.current?.focus();
    return () => {
      alive.current = false;
    };
  }, []);

  // One row to start with, for the first field a mass edit may change (`mass: false`, such as a squad number, which is
  // changed one player at a time).
  const startBlank = (table: readonly EditField[]) => {
    const row = freshRow(table, new Set());
    setDraft({ ...EMPTY_DRAFT, rows: row ? [row] : [] });
  };

  useEffect(() => {
    let cancelled = false;
    fieldTable(entity).then(
      (table) => {
        if (cancelled) {
          return;
        }
        setFields(table);
        startBlank(table);
        focusFirst.current = true;
      },
      (e) => {
        if (!cancelled) {
          setFieldsError(describeError(e));
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [entity]);

  useEffect(() => {
    if (focusFirst.current) {
      const select = dialog.current?.querySelector<HTMLElement>(".mass-field");
      if (select) {
        select.focus();
        focusFirst.current = false;
      }
    }
  });

  // A new preview scrolls into view: with several rows it starts below the form.
  useEffect(() => {
    if (preview !== null) {
      summary.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [preview]);

  // A disabled control cannot keep focus: when a call is over, focus that was lost with it goes to the control that
  // carries on, the outcome or Preview.
  const wasBusy = useRef(false);
  useEffect(() => {
    const was = wasBusy.current;
    wasBusy.current = busy !== null;
    if (!was || busy !== null) {
      return;
    }
    const box = dialog.current;
    const active = document.activeElement;
    if (box && active instanceof HTMLElement && box.contains(active) && !active.matches(":disabled")) {
      return;
    }
    const button = previewButton.current;
    const next = applied
      ? result.current
      : button && !button.disabled
        ? button
        : box?.querySelector<HTMLElement>(".mass-field");
    next?.focus();
  }, [busy, applied]);

  // The rows --------------------------------------------------------------------------------------------------------

  // What the form stands for, once every row and condition can be applied.
  const template = fields === null ? null : templateOf(draft, entity, "", fields);
  const complete = template !== null;
  // What the rows say and whom they are for, so that a preview is applicable only for them as they are.
  const draftKey = JSON.stringify([target, template]);
  const previewed = preview !== null && preview.key === draftKey ? preview.data : null;
  const current = applied ? null : previewed;

  // The calls ---------------------------------------------------------------------------------------------------------

  /** Runs one call at a time; what it throws is shown. */
  const run = async (what: Busy, task: () => Promise<void>) => {
    if (running.current) {
      return;
    }
    running.current = true;
    setBusy(what);
    setError(null);
    try {
      await task();
    } catch (e) {
      if (alive.current) {
        setError(describeError(e));
      }
    } finally {
      running.current = false;
      if (alive.current) {
        setBusy(null);
      }
    }
  };

  const showPreview = () =>
    template !== null &&
    run("preview", async () => {
      try {
        const data = await planMassEdit(scope.query, scope.filters, template, targetUids);
        if (alive.current) {
          setPreview({ data, key: draftKey, conditional: (template.only?.length ?? 0) > 0 });
        }
      } catch (e) {
        if (alive.current) {
          setPreview(null);
        }
        throw e;
      }
    });

  const apply = () =>
    current !== null &&
    current.changes > 0 &&
    run("apply", async () => {
      try {
        const done = await applyMassEdit(current.id);
        // The game has changed: the lists, the profile and the change log read it again.
        if (done.applied > 0) {
          onEdited();
        }
        if (alive.current) {
          setReport(done);
          setUndone(null);
        }
      } catch (e) {
        // The plan is gone or out of date: it is previewed again.
        if (alive.current) {
          setPreview(null);
        }
        throw e;
      }
    });

  const undo = () =>
    report !== null &&
    run("undo", async () => {
      const done = await undoBatch(report.batch);
      if (done.undone > 0) {
        onEdited();
      }
      // The failures only have the numbers of the changes: the log names them.
      let log: LoggedChange[] = [];
      if (done.failed.length > 0) {
        try {
          log = await changeLog();
        } catch {
          // They are then told by number.
        }
      }
      if (alive.current) {
        setUndone({ undone: done.undone, problems: undoFailureLines(done.failed, log) });
      }
    });

  const canUndo = report !== null && report.applied > 0 && (undone === null || undone.problems.length > 0);
  const scopeText =
    count === 0
      ? text.scopeNone(entity)
      : count > MASS_LIMIT
        ? text.scopeTooMany(entity, count, MASS_LIMIT)
        : (scope.club ?? scope.team) !== undefined
          ? text.scopeClub(entity, count, scope.club ?? scope.team ?? "")
          : target === "picked"
            ? text.scopePicked(entity, count)
            : target === "view"
              ? text.scopeView(entity, count)
              : text.scope(entity, count);
  // The choices of Apply to, while the dialog is for a list: the rows picked only while there are some.
  const targets: [MassTarget, string][] =
    scope.inView === undefined
      ? []
      : [
          ...(scope.picked?.length ? [["picked", text.targetPicked(scope.picked.length)] as [MassTarget, string]] : []),
          ["view", text.targetView(scope.inView.length)],
          ["all", text.targetAll(scope.total)],
        ];
  const applyTitle =
    current === null ? text.applyFirst : current.changes === 0 ? text.applyNothing : text.applyTitle(current.changes);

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
        className="modal mass-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={scopeId}
        aria-busy={busy !== null || undefined}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id={titleId}>{text.title[entity]}</h2>
          <p id={scopeId} className={count > MASS_LIMIT ? "mass-scope warn" : "mass-scope"}>
            {scopeText}
          </p>
          {!blocked && target === "all" && scope.total > scope.shown && (
            <p className="mass-scope-note">{text.scopeAll(scope.shown)}</p>
          )}
        </header>

        <div className="modal-body">
          {targets.length > 0 && (
            <fieldset className="mass-target" disabled={busy !== null || applied}>
              <legend>{text.applyTo}</legend>
              {targets.map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={`${scopeId}-target`}
                    value={value}
                    checked={target === value}
                    onChange={() => setTarget(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          {fieldsError !== null && (
            <div className="banner" role="alert">
              {text.fieldsFailed(fieldsError)}
            </div>
          )}
          {!blocked && fields === null && fieldsError === null && (
            <p className="muted" role="status">
              {text.loadingFields}
            </p>
          )}

          {!blocked && fields !== null && draft.rows.length > 0 && (
            <>
              <form
                className="mass-form"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  void showPreview();
                }}
              >
                <fieldset className="mass-fields" disabled={busy !== null || applied} aria-label={text.fieldsLabel}>
                  <StartFrom
                    saved={starts.saved}
                    offered={starts.offered}
                    onPick={(picked) => {
                      if (picked === null) {
                        startBlank(fields);
                      } else {
                        setDraft(draftOf(picked, fields));
                      }
                    }}
                  />
                  <ChangesForm entity={entity} fields={fields} draft={draft} onChange={setDraft}>
                    <span className="mass-hint">{complete ? "" : text.previewBlocked}</span>
                    <SaveAsTemplate template={template} />
                    <button
                      ref={previewButton}
                      type="submit"
                      className="mass-preview"
                      disabled={!complete}
                      data-tip={complete ? undefined : text.previewBlocked}
                    >
                      {busy === "preview" ? text.previewing : text.preview}
                    </button>
                  </ChangesForm>
                </fieldset>
              </form>

              {/* A live region that is always there, so that it is read out when the preview fills it. */}
              <p ref={summary} className="mass-summary" role="status">
                {previewed ? summaryText(entity, previewed, preview?.conditional === true) : ""}
              </p>
              {current !== null && <PreviewTable entity={entity} preview={current} fields={byKey} />}
              {current !== null && current.skippedCount > 0 && <SkippedList entity={entity} preview={current} />}
            </>
          )}
        </div>

        {/* What the last Apply or Undo did: outside the scrolling body, so that it is always in view. It is a Tab stop
            once it has something to say, so that a long list of problems can be scrolled with the keyboard. */}
        <div
          ref={result}
          className="mass-result"
          role="status"
          aria-live="polite"
          tabIndex={applied || undone !== null ? 0 : -1}
        >
          {report !== null && (
            <>
              <p>{text.applied(report.applied)}</p>
              <Problems
                lines={report.failed.map((failed) =>
                  text.failure(failed.name, fieldLabel(entity, failed.field), describeError(failed.error)),
                )}
              />
            </>
          )}
          {undone !== null && (
            <>
              <p>{text.undone(undone.undone)}</p>
              <Problems lines={undone.problems} />
            </>
          )}
        </div>
        {error !== null && (
          <div className="banner mass-error" role="alert">
            {error}
          </div>
        )}

        <footer className="modal-foot">
          <span className="mass-foot-note">{applied || blocked ? "" : text.hint}</span>
          {canUndo && (
            <button
              type="button"
              className="mass-undo"
              disabled={busy !== null}
              data-tip={text.undoTitle}
              onClick={() => void undo()}
            >
              {busy === "undo" ? text.undoing : text.undo}
            </button>
          )}
          {!applied && !blocked && (
            <button
              type="button"
              className="primary mass-apply"
              disabled={current === null || current.changes === 0 || busy !== null}
              data-tip={applyTitle}
              onClick={() => void apply()}
            >
              {busy === "apply" ? text.applying : text.apply}
            </button>
          )}
          <button type="button" className="mass-close" disabled={busy !== null} onClick={onClose}>
            {text.close}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** What a preview comes to; with conditions, after how many meet them, and about those alone. */
function summaryText(entity: Entity, preview: MassPreview, conditional: boolean): string {
  const said = text.summary(entity, { ...preview, targets: preview.matching });
  return conditional ? `${templateText.meet(entity, preview.matching, preview.targets)} ${said}` : said;
}

/**
 * Save as template: the button, the box for the name once it is pressed, and what saving came to, said until the form
 * changes. Without a template (a row that cannot be applied) there is nothing to save.
 */
function SaveAsTemplate({ template }: { template: Template | null }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  // What the last save came to, and the form it was about.
  const [outcome, setOutcome] = useState<{ of: string; saved?: string; error?: string } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const of = JSON.stringify(template);
  const said = outcome !== null && outcome.of === of ? outcome : null;

  const close = () => {
    setOpen(false);
    setName("");
    requestAnimationFrame(() => button.current?.focus());
  };

  const save = async () => {
    const wanted = name.trim();
    if (wanted === "" || template === null) {
      return;
    }
    try {
      await keepTemplate({ ...template, name: wanted });
      setOutcome({ of, saved: wanted });
      close();
    } catch (e) {
      setOutcome({ of, error: describeError(e) });
    }
  };

  return (
    <>
      {open ? (
        // A form cannot stand in another: Enter and Save are answered here.
        <span
          className="saved-form template-form"
          data-takes-escape
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
              e.preventDefault();
              void save();
            } else if (e.key === "Escape") {
              e.stopPropagation();
              e.preventDefault();
              close();
            }
          }}
        >
          <input
            autoFocus
            value={name}
            maxLength={50}
            placeholder={changesText.templatePlaceholder}
            aria-label={changesText.templatePlaceholder}
            spellCheck={false}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <button type="button" disabled={name.trim() === "" || template === null} onClick={() => void save()}>
            {changesText.saveTemplateButton}
          </button>
        </span>
      ) : (
        <button
          type="button"
          ref={button}
          className="template-button"
          disabled={template === null}
          onClick={() => {
            setOpen(true);
            setOutcome(null);
          }}
        >
          {templateText.saveAs}
        </button>
      )}
      {said !== null &&
        (said.error !== undefined ? (
          <span className="row-error" role="alert">
            {said.error}
          </span>
        ) : (
          <span className="template-saved" role="status">
            {changesText.templateSaved(said.saved ?? "")}
          </span>
        ))}
    </>
  );
}

/** "Name", "UID": the column heads of the tables of people and clubs. */
const idHead = (entity: Entity) => (entity === "staff" ? profileText.id : profileText.uid);

interface PreviewTableProps {
  entity: Entity;
  preview: MassPreview;
  /** The editable fields by key, to turn stored values into shown ones. */
  fields: ReadonlyMap<string, EditField>;
}

/** The first changes of a preview, as "Finishing 17 → 20", and how many more there are. */
function PreviewTable({ entity, preview, fields }: PreviewTableProps) {
  const { rows, heals, keepsPlaying } = preview;
  const listed = rows.length + heals.length + keepsPlaying.length;
  if (listed === 0) {
    return null;
  }
  const more = preview.changes - listed;
  const who = (name: string, uid: number, key: string) => (
    <>
      <td className="name">{name}</td>
      <td className="uid">{uid}</td>
      <td>{fieldLabel(entity, key)}</td>
    </>
  );
  return (
    <div className="mass-listing">
      <div className="mass-table-wrap" role="region" aria-label={text.tableLabel} tabIndex={0}>
        <table className="grid mass-grid mass-changes">
          <thead>
            <tr>
              <th>{text.columns.name}</th>
              <th>{idHead(entity)}</th>
              <th>{text.columns.field}</th>
              <th>{text.columns.change}</th>
            </tr>
          </thead>
          <tbody>
            {/* The steps on the game's own lists first, as they are written first. */}
            {heals.map((heal) => (
              <tr key={`${heal.uid}:injuries`}>
                {who(heal.name, heal.uid, "injuries")}
                <td className="change-value">{valueChange(formatNumber(heal.injuries), formatNumber(0))}</td>
              </tr>
            ))}
            {keepsPlaying.map((kept) => (
              <tr key={`${kept.uid}:retirement`}>
                {who(kept.name, kept.uid, "retirement")}
                <td className="change-value">
                  {kept.retires === null
                    ? changesText.keptPlaying(null)
                    : valueChange(formatDate(kept.retires), profileText.none)}
                </td>
              </tr>
            ))}
            {rows.map((row) => {
              const field = fields.get(row.field);
              const shown = (stored: number) => (field ? shownValue(field, stored) : stored);
              return (
                <tr key={`${row.uid}:${row.field}`}>
                  {who(row.name, row.uid, row.field)}
                  {/* An attribute or a percentage is stored on a finer scale than it is shown: the hover text has the
                      stored values. */}
                  <td
                    className="change-value"
                    title={isStoredFiner(field) ? changesText.stored(valueChange(row.old, row.new)) : undefined}
                  >
                    {valueChange(valueText(field, shown(row.old)), valueText(field, shown(row.new)))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {more > 0 && <p className="mass-more">{text.more(more)}</p>}
    </div>
  );
}

/** The values a preview leaves alone, with the reasons, behind a line that opens the list. */
function SkippedList({ entity, preview }: { entity: Entity; preview: MassPreview }) {
  const more = preview.skippedCount - preview.skipped.length;
  return (
    <details className="mass-skipped">
      <summary>{text.skippedHeading(preview.skippedCount)}</summary>
      <div className="mass-table-wrap" role="region" aria-label={text.skippedLabel} tabIndex={0}>
        <table className="grid mass-grid">
          <thead>
            <tr>
              <th>{text.columns.name}</th>
              <th>{idHead(entity)}</th>
              <th>{text.columns.field}</th>
              <th>{text.columns.reason}</th>
            </tr>
          </thead>
          <tbody>
            {preview.skipped.map((skipped) => (
              <tr key={`${skipped.uid}:${skipped.field}`}>
                <td className="name">{skipped.name}</td>
                <td className="uid">{skipped.uid}</td>
                <td>{fieldLabel(entity, skipped.field)}</td>
                <td className="reason">
                  {describeError({ code: skipped.code, params: skipped.params, message: skipped.reason })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {more > 0 && <p className="mass-more">{text.more(more)}</p>}
    </details>
  );
}

/** Most lines of what went wrong the dialog lists; the rest is counted. */
const PROBLEMS_SHOWN = 100;

/** Lines of what went wrong, the first ones; nothing when there are none. */
function Problems({ lines }: { lines: string[] }) {
  if (lines.length === 0) {
    return null;
  }
  const shown = lines.slice(0, PROBLEMS_SHOWN);
  return (
    <ul className="edit-problems mass-problems">
      {shown.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
      {lines.length > shown.length && <li>{text.more(lines.length - shown.length)}</li>}
    </ul>
  );
}
