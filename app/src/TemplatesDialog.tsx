// The user's templates, in one dialog with three faces: the list of them, the form that makes or changes one, and the
// box another's template is pasted into or read into from a file. A template is applied to one from the Recipes menu
// of a profile and to many from a mass edit (see `RecipeMenu`, `MassEditDialog`).

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { call } from "./api";
import { ChangesForm, freshRow, StartFrom, useStarts } from "./ChangesForm";
import { deleteTemplate, exportTemplate, keepTemplate, readTemplate, sharedTemplate, templates } from "./editing";
import { fieldTable } from "./fieldTables";
import { describeError } from "./format";
import { changesText, exportText, massEditText, recipeText, templateText as text } from "./labels";
import { draftOf, EMPTY_DRAFT, isAction, templateOf, type TemplateDraft } from "./massDraft";
import { templateLine } from "./templateWords";
import type { EditField, Entity, ExportReport, Template } from "./types";
import { useModal } from "./useModal";

const ENTITIES: readonly Entity[] = ["player", "staff", "club"];

/** The most a template's name holds. */
const NAME_LENGTH = 50;

/** How long Copy says Copied. */
const COPIED_MS = 2_000;

type Tables = Partial<Record<Entity, EditField[]>>;

/** The form of one template, while it is up. */
interface Form {
  /** The name of the kept template that is changed; none for a new one. */
  insteadOf?: string;
  name: string;
  entity: Entity;
  draft: TemplateDraft;
  /** What the form held when it opened, to tell whether it was changed; null for one that is not kept anywhere yet. */
  opened: string | null;
}

/** What a form holds, without the numbers that only tell its rows apart. */
const contents = ({ name, entity, draft }: Omit<Form, "opened">) =>
  JSON.stringify([name, entity, draft], (key, value) => (key === "id" ? undefined : value));

/** A form with one row, for the first field. */
function blankDraft(fields: readonly EditField[]): TemplateDraft {
  const row = freshRow(fields, new Set());
  return { ...EMPTY_DRAFT, rows: row ? [row] : [] };
}

type Face = "list" | "form" | "import";

export function TemplatesDialog({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const noteId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const [face, setFace] = useState<Face>("list");
  const [list, setList] = useState<Template[] | null>(null);
  const [tables, setTables] = useState<Tables>({});
  const [form, setForm] = useState<Form | null>(null);
  const [pasted, setPasted] = useState("");
  // The question that is up: whether to delete the template of this name, or to discard the form's changes.
  const [asking, setAsking] = useState<{ delete: string } | "discard" | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [report, setReport] = useState<ExportReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toList = useCallback(() => {
    setFace("list");
    setForm(null);
    setPasted("");
    setAsking(null);
    setError(null);
  }, []);
  const back = () => {
    if (form !== null && (form.opened === null || contents(form) !== form.opened)) {
      setAsking("discard");
    } else {
      toList();
    }
  };

  // Escape takes a question back, then goes back to the list, then closes.
  useModal(dialog, !busy, asking !== null ? () => setAsking(null) : face === "list" ? onClose : back);

  // Focus comes to the dialog, and goes back to what had it once it closes.
  useEffect(() => {
    alive.current = true;
    const before = document.activeElement;
    return () => {
      alive.current = false;
      if (before instanceof HTMLElement && before.isConnected) {
        before.focus();
      }
    };
  }, []);

  useEffect(() => {
    let current = true;
    const failed = (e: unknown) => current && setError(describeError(e));
    templates().then((read) => current && setList(read), failed);
    for (const entity of ENTITIES) {
      fieldTable(entity).then((table) => current && setTables((old) => ({ ...old, [entity]: table })), failed);
    }
    return () => {
      current = false;
    };
  }, []);

  // Each face starts on what is filled in first.
  useEffect(() => {
    const box = dialog.current;
    const first = face === "form" ? 'input[name="name"]' : face === "import" ? "textarea" : null;
    ((first && box?.querySelector<HTMLElement>(first)) || box)?.focus();
  }, [face]);

  // A question starts on its safe answer; a button that went takes focus with it, which comes back to the dialog.
  useEffect(() => {
    if (asking !== null) {
      cancel.current?.focus();
    } else if (!busy && (document.activeElement === document.body || document.activeElement === null)) {
      dialog.current?.focus();
    }
  }, [asking, busy, list]);

  useEffect(() => {
    if (copied === null) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(null), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  /** Runs one call at a time; what it throws is shown. */
  const run = async (task: () => Promise<void>) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await task();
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

  /** Opens the form filled with `template`, or with one empty row; `kept` is whether it is kept under its name. */
  const openForm = (template: Template | null, kept: boolean) => {
    const entity = (template?.entity ?? "player") as Entity;
    const fields = tables[entity];
    if (fields === undefined) {
      return;
    }
    const filled = {
      insteadOf: kept ? template?.name : undefined,
      name: template?.name ?? "",
      entity,
      draft: template ? draftOf(template, fields) : blankDraft(fields),
    };
    // A template that was read from a text is not kept yet: leaving it asks, as for one that was changed.
    setForm({ ...filled, opened: template !== null && !kept ? null : contents(filled) });
    setError(null);
    setReport(null);
    setFace("form");
  };

  const copy = (name: string) =>
    run(async () => {
      await navigator.clipboard.writeText(await sharedTemplate(name));
      setCopied(name);
    });

  const write = (name: string) =>
    run(async () => {
      setReport(null);
      const done = await exportTemplate(name);
      if (alive.current) {
        setReport(done);
      }
    });

  const show = () =>
    run(async () => {
      if (report !== null) {
        await call("show_export", { path: report.path });
      }
    });

  const remove = (name: string) =>
    run(async () => {
      setAsking(null);
      const left = await deleteTemplate(name);
      if (alive.current) {
        setList(left);
        setReport(null);
      }
    });

  const fields = form ? tables[form.entity] : undefined;
  const template = form && fields ? templateOf(form.draft, form.entity, form.name.trim(), fields) : null;
  const complete = template !== null && template.name !== "";

  const save = () =>
    run(async () => {
      if (form === null || template === null || !complete) {
        return;
      }
      const left = await keepTemplate(template, form.insteadOf);
      if (alive.current) {
        setList(left);
        toList();
      }
    });

  const read = () =>
    run(async () => {
      const found = await readTemplate(pasted);
      if (alive.current) {
        openForm(found, false);
      }
    });

  const title =
    face === "list" ? text.title : face === "import" ? text.importTitle : (form?.insteadOf ?? text.newTitle);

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
        className="modal mass-dialog templates-dialog"
        data-face={face}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={face === "list" ? noteId : undefined}
        aria-busy={busy || undefined}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          {face === "list" && (
            <p id={noteId} className="mass-scope-note">
              {text.note}
            </p>
          )}
        </header>

        <div className="modal-body">
          {face === "list" && list !== null && list.length === 0 && <p className="muted templates-none">{text.empty}</p>}
          {face === "list" && list !== null && list.length > 0 && (
            <div className="mass-table-wrap" role="region" aria-label={text.title} tabIndex={0}>
              <table className="grid mass-grid templates-grid">
                <thead>
                  <tr>
                    <th>{text.name}</th>
                    <th>{text.for}</th>
                    <th>
                      <span className="sr-only">{text.actionsColumn}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((kept) => {
                    const entity = kept.entity as Entity;
                    const byKey = new Map((tables[entity] ?? []).map((field) => [field.key, field] as const));
                    const line = templateLine(kept, byKey);
                    return (
                      <tr key={kept.name} data-name={kept.name}>
                        <td className="templates-name">
                          <button
                            type="button"
                            className="link-button template-open"
                            disabled={busy || tables[entity] === undefined}
                            onClick={() => openForm(kept, true)}
                          >
                            {kept.name}
                          </button>
                          <span className="muted templates-line" title={line}>
                            {line}
                          </span>
                        </td>
                        <td>{text.kinds[entity]}</td>
                        <td className="freeze-remove">
                          <button
                            type="button"
                            className="link-button template-copy"
                            disabled={busy}
                            onClick={() => void copy(kept.name)}
                          >
                            {copied === kept.name ? text.copied : text.copy}
                          </button>
                          <button
                            type="button"
                            className="link-button template-export"
                            disabled={busy}
                            onClick={() => void write(kept.name)}
                          >
                            {exportText.export}
                          </button>
                          <button
                            type="button"
                            className="icon-button template-delete"
                            aria-label={text.delete(kept.name)}
                            disabled={busy}
                            onClick={() => setAsking({ delete: kept.name })}
                          >
                            <svg viewBox="0 0 20 20" aria-hidden="true">
                              <path d="m5 5 10 10M15 5 5 15" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {face === "form" && form !== null && fields !== undefined && (
            <fieldset className="mass-fields" disabled={busy}>
              <div className="template-head shape-fields">
                <label>
                  <span>{text.name}</span>
                  <input
                    name="name"
                    className="mass-input"
                    value={form.name}
                    maxLength={NAME_LENGTH}
                    spellCheck={false}
                    autoComplete="off"
                    onChange={(e) => setForm({ ...form, name: e.currentTarget.value })}
                  />
                </label>
                <label>
                  <span>{text.for}</span>
                  <select
                    name="entity"
                    value={form.entity}
                    disabled={
                      form.insteadOf !== undefined ||
                      form.draft.only.length > 0 ||
                      form.draft.rows.some((row) => row.text !== "" || row.step !== undefined || isAction(row.target))
                    }
                    onChange={(e) => {
                      const entity = e.currentTarget.value as Entity;
                      const table = tables[entity];
                      if (table) {
                        setForm({ ...form, entity, draft: blankDraft(table) });
                      }
                    }}
                  >
                    {ENTITIES.map((entity) => (
                      <option key={entity} value={entity}>
                        {text.kinds[entity]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {form.insteadOf === undefined && (
                <Starts
                  key={form.entity}
                  entity={form.entity}
                  onPick={(picked) =>
                    setForm({ ...form, draft: picked ? draftOf(picked, fields) : blankDraft(fields) })
                  }
                />
              )}
              <ChangesForm
                entity={form.entity}
                fields={fields}
                draft={form.draft}
                onChange={(draft) => setForm({ ...form, draft })}
              />
            </fieldset>
          )}

          {face === "import" && (
            <div className="template-import">
              <textarea
                name="text"
                rows={10}
                placeholder={text.paste}
                aria-label={text.paste}
                spellCheck={false}
                value={pasted}
                disabled={busy}
                onChange={(e) => setPasted(e.currentTarget.value)}
              />
              <input
                ref={file}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  const input = e.currentTarget;
                  const chosen = input.files?.[0];
                  // The same file can be chosen again, say once it was mended.
                  if (chosen) {
                    void run(async () => {
                      const content = await chosen.text();
                      input.value = "";
                      setPasted(content);
                    });
                  }
                }}
              />
              <button type="button" className="template-file" disabled={busy} onClick={() => file.current?.click()}>
                {text.chooseFile}
              </button>
            </div>
          )}
        </div>

        {/* What Export wrote: a live region that is always there. */}
        <div className="mass-result" role="status" aria-live="polite">
          {face === "list" && report !== null && (
            <>
              <p>{text.exported(report.file)}</p>
              <p className="export-folder">{exportText.folder(report.folder)}</p>
              <button type="button" data-tip={exportText.showTitle} disabled={busy} onClick={() => void show()}>
                {exportText.show}
              </button>
            </>
          )}
        </div>
        {error !== null && (
          <div className="banner mass-error" role="alert">
            {error}
          </div>
        )}

        <footer className="modal-foot">
          <span className="mass-foot-note">
            {asking === "discard"
              ? text.discard
              : asking !== null
                ? text.confirmDelete(asking.delete)
                : face === "form" && !complete
                  ? text.saveBlocked
                  : ""}
          </span>
          {asking !== null ? (
            <>
              <button
                type="button"
                className="destroy template-confirm"
                onClick={() => (asking === "discard" ? toList() : void remove(asking.delete))}
              >
                {asking === "discard" ? text.discardConfirm : text.deleteConfirm}
              </button>
              <button ref={cancel} type="button" className="template-keep" onClick={() => setAsking(null)}>
                {recipeText.cancel}
              </button>
            </>
          ) : face === "list" ? (
            <>
              <button
                type="button"
                className="template-new"
                disabled={busy || tables.player === undefined}
                onClick={() => openForm(null, false)}
              >
                {text.create}
              </button>
              <button
                type="button"
                className="template-import-open"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setReport(null);
                  setFace("import");
                }}
              >
                {text.import}
              </button>
              <button type="button" className="mass-close" disabled={busy} onClick={onClose}>
                {massEditText.close}
              </button>
            </>
          ) : (
            <>
              {face === "form" ? (
                <button
                  type="button"
                  className="primary template-save"
                  disabled={busy || !complete}
                  onClick={() => void save()}
                >
                  {changesText.saveTemplateButton}
                </button>
              ) : (
                <button
                  type="button"
                  className="primary template-read"
                  disabled={busy || pasted.trim() === ""}
                  onClick={() => void read()}
                >
                  {text.read}
                </button>
              )}
              <button type="button" className="template-back" disabled={busy} onClick={back}>
                {text.back}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** Start from, with what there is for the kind of thing the form is for. */
function Starts({ entity, onPick }: { entity: Entity; onPick: (template: Template | null) => void }) {
  const { saved, offered } = useStarts(entity);
  return <StartFrom saved={saved} offered={offered} onPick={onPick} />;
}
