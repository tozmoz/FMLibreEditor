// Recipes: ready-made sets of changes to one player or one club, such as "Make a wonderkid". The Recipes button sits
// beside Max attributes in a player's and a member of staff's profile and in the header of a club's, and opens a menu
// of them; the command palette lists the recipes of the profile on show too. Picking one opens a dialog that says
// exactly what it would write, like the preview of a mass edit, applies it as one batch, and can undo it. The user's
// templates for this kind of thing are the menu's last section and open the same dialog; its last item opens the
// templates themselves (see `TemplatesDialog`). A player's menu also has Copy from players and Build a player, after
// the recipes (see `CloneDialog` and `BuildDialog`).

import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { BuildDialog } from "./BuildDialog";
import { CloneDialog } from "./CloneDialog";
import { valueText } from "./editDraft";
import {
  applyTemplate,
  changeLog,
  isStoredFiner,
  planRecipe,
  planTemplate,
  recipes,
  shownValue,
  templates,
  undoBatch,
} from "./editing";
import { fieldTable } from "./fieldTables";
import { describeError, formatDate, formatNumber } from "./format";
import {
  changesText,
  fieldLabel,
  massEditText,
  profileText,
  recipeText as text,
  shapingText,
  templateText,
  valueChange,
} from "./labels";
import { undoFailureLines } from "./massDraft";
import { TeamActionMenu, type MenuAction } from "./TeamActionMenu";
import { conditionText, recipeName, recipeNote, templateLine } from "./templateWords";
import type {
  EditField,
  LoggedChange,
  MassReport,
  PlayerDetails,
  RecipeInfo,
  Template,
  TemplateCondition,
  TemplatePreview,
} from "./types";
import { useModal } from "./useModal";
import { EditorContext } from "./useProfileEditing";

/** What the command palette reaches of the Recipes button on show (see `App`). */
export interface RecipeHost {
  /** The Recipes button; null while it is not on the page. */
  button: () => HTMLButtonElement | null;
  /** The recipes it offers now, by key; one that is not for this player is left out. */
  keys: readonly string[];
  /** Opens the dialog of the recipe `key`. */
  open: (key: string) => void;
}

/** The Recipes buttons on the page, the one mounted last at the end. */
const hosts: RefObject<RecipeHost | null>[] = [];

/**
 * The Recipes button the command palette speaks for: the last one mounted that can be pressed and is in the view on
 * show (a profile left open in another tab stays on the page, hidden), and in the profile the keys reach (not one in a
 * list's tab that is hidden, nor the other of two side by side: see `.profile-slot.behind`). Null when there is none.
 */
export function recipesOnShow(): RecipeHost | null {
  for (let i = hosts.length - 1; i >= 0; i--) {
    const host = hosts[i].current;
    const button = host?.button();
    if (
      host &&
      button &&
      !button.disabled &&
      button.closest(".workspace.inactive") === null &&
      button.closest(".profile-slot.behind") === null
    ) {
      return host;
    }
  }
  return null;
}

/** The actions of a player's menu that are not recipes, by their keys, which no recipe has. */
const COPY_KEY = "copyPlayers";
const BUILD_KEY = "buildPlayer";

/** The palette's name for a recipe: "Recipe: Make a wonderkid"; the two other dialogs go by their own names. */
export const recipeCommand = (key: string) =>
  key === COPY_KEY
    ? shapingText.copyTitle
    : key === BUILD_KEY
      ? shapingText.buildTitle
      : text.command(recipeName(key));

interface RecipeMenuProps {
  /** A member of staff has no recipes: his menu has the templates alone. */
  entity: "player" | "staff" | "club";
  uid: number;
  name: string;
  /** The age of a player or a member of staff, which some go by; null when it is not known, and for a club. */
  age?: number | null;
  /** A player's profile, which Copy from players and Build a player start from. */
  player?: PlayerDetails;
}

/** What the dialog applies: a recipe, or one of the user's templates. */
type Source = { recipe: RecipeInfo } | { template: Template };

/** The longest note a template's menu item has: its changes in words, cut there. */
const NOTE_LENGTH = 100;

/**
 * The Recipes button and its menu, and the dialog of what was picked. Nothing at all until the app has said which
 * recipes there are. A recipe or a template whose condition on age this player does not meet (a wonderkid older than
 * 21) is dimmed, and its hover text says the condition.
 */
export function RecipeMenu({ entity, uid, name, age = null, player }: RecipeMenuProps) {
  const { editable, openTemplates } = useContext(EditorContext);
  const [offered, setOffered] = useState<RecipeInfo[] | null>(null);
  const [open, setOpen] = useState<Source | null>(null);
  // The user's templates for this kind of thing, read when the button comes and each time the menu opens, with the
  // field table their words go by.
  const [saved, setSaved] = useState<Template[]>([]);
  const [fields, setFields] = useState<EditField[]>([]);
  // Copy from players or Build a player, while its dialog is open.
  const [shaping, setShaping] = useState<typeof COPY_KEY | typeof BUILD_KEY | null>(null);
  // Neither stays open over another player.
  useEffect(() => setShaping(null), [uid]);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const mounted = useRef(true);
  const byKey = useMemo(() => new Map(fields.map((field) => [field.key, field] as const)), [fields]);

  useEffect(() => {
    let current = true;
    recipes()
      .then((all) => current && setOffered(all.filter((recipe) => recipe.template.entity === entity)))
      .catch(() => current && setOffered([]));
    return () => {
      current = false;
    };
  }, [entity]);

  const readTemplates = useCallback(() => {
    templates(entity)
      .then((all) => mounted.current && setSaved(all.filter((template) => template.entity === entity)))
      .catch(() => {});
    fieldTable(entity)
      .then((table) => mounted.current && setFields(table))
      .catch(() => {});
  }, [entity]);

  useEffect(() => {
    mounted.current = true;
    readTemplates();
    return () => {
      mounted.current = false;
    };
  }, [readTemplates]);

  // Once the dialog is gone, focus goes back to the button that opened it.
  useEffect(() => {
    const isOpen = open !== null || shaping !== null;
    if (wasOpen.current && !isOpen) {
      button.current?.focus();
    }
    wasOpen.current = isOpen;
  }, [open, shaping]);

  /** The condition on age this one does not meet, if there is one. */
  const tooOld = ({ only = [] }: Template): TemplateCondition | undefined =>
    only.find(
      ({ field, atLeast, atMost }) =>
        field === "age" &&
        (age === null || (atLeast !== undefined && age < atLeast) || (atMost !== undefined && age > atMost)),
    );
  const item = (action: string, label: string, template: Template, note: string, section?: string) => {
    const unmet = tooOld(template);
    return {
      action,
      label,
      title: unmet ? conditionText(unmet, entity, byKey) : note,
      waiting: unmet !== undefined,
      dialog: true,
      section,
    };
  };
  const noteOf = (template: Template) => {
    const line = templateLine(template, byKey);
    return line.length > NOTE_LENGTH ? `${line.slice(0, NOTE_LENGTH - 1)}…` : line;
  };
  const listed = offered ?? [];
  const actions: MenuAction<string>[] = [
    ...listed.map((recipe) => item(recipe.key, recipeName(recipe.key), recipe.template, recipeNote(recipe.key))),
    ...(player && listed.length > 0
      ? [
          { action: COPY_KEY, label: shapingText.copyMenu, title: shapingText.copyNote, waiting: false, dialog: true },
          { action: BUILD_KEY, label: shapingText.buildMenu, title: shapingText.buildNote, waiting: false, dialog: true },
        ]
      : []),
    // The user's templates last, under their own heading; their keys cannot be a recipe's.
    ...saved.map((template) =>
      item(TEMPLATE_KEY + template.name, template.name, template, noteOf(template), text.templates),
    ),
    ...(openTemplates
      ? [{ action: EDIT_KEY, label: templateText.edit, title: "", waiting: false, dialog: true, section: text.templates }]
      : []),
  ];
  const pick = (key: string) => {
    if (key === COPY_KEY || key === BUILD_KEY) {
      setShaping(key);
    } else if (key === EDIT_KEY) {
      openTemplates?.();
    } else if (key.startsWith(TEMPLATE_KEY)) {
      const template = saved.find((other) => other.name === key.slice(TEMPLATE_KEY.length));
      setOpen(template ? { template } : null);
    } else {
      const recipe = listed.find((other) => other.key === key);
      setOpen(recipe ? { recipe } : null);
    }
  };

  // What the command palette reaches of this button, kept up to date as soon as a render is on screen.
  const host = useRef<RecipeHost | null>(null);
  useLayoutEffect(() => {
    host.current = {
      button: () => button.current,
      keys:
        open === null && shaping === null
          ? [
              ...listed.filter((recipe) => !tooOld(recipe.template)).map((recipe) => recipe.key),
              ...(player && listed.length > 0 ? [COPY_KEY, BUILD_KEY] : []),
            ]
          : [],
      open: pick,
    };
  });
  useEffect(() => {
    hosts.push(host);
    return () => {
      hosts.splice(hosts.indexOf(host), 1);
    };
  }, []);

  if (offered === null || actions.length === 0) {
    return null;
  }
  return (
    <>
      <TeamActionMenu
        actions={actions}
        editable={editable}
        busy={false}
        onPick={pick}
        onOpen={readTemplates}
        buttonRef={button}
        label={text.button}
        title={text.buttonTitle}
        className="max-toggle squad-more recipe-toggle"
      />
      {open && <RecipeDialog source={open} entity={entity} uid={uid} name={name} onClose={() => setOpen(null)} />}
      {player && shaping === COPY_KEY && <CloneDialog key={uid} player={player} onClose={() => setShaping(null)} />}
      {player && shaping === BUILD_KEY && <BuildDialog key={uid} player={player} onClose={() => setShaping(null)} />}
    </>
  );
}

/** What the action of a template in the menu starts with, before its name; the item that opens the templates. */
const TEMPLATE_KEY = "template:";
const EDIT_KEY = "editTemplates";

/** What a call is under way for, while one is. */
type Busy = "preview" | "apply" | "undo";

/** What the dialog says about the undo: how many changes were taken back, and the ones that could not be. */
interface UndoOutcome {
  undone: number;
  problems: string[];
}

interface RecipeDialogProps {
  source: Source;
  entity: "player" | "staff" | "club";
  uid: number;
  /** The player, the member of staff or the club it is written to. */
  name: string;
  onClose: () => void;
}

/**
 * The dialog of a recipe or a template: it works it out as soon as it opens and lists what it would write, value by value,
 * with what stays because it is as good already and what is left alone and why. Apply writes it as one batch; Undo
 * takes the batch back. For someone who does not meet its conditions it says which. Laid out as the preview of a mass
 * edit is.
 */
function RecipeDialog({ source, entity, uid, name, onClose }: RecipeDialogProps) {
  const { onEdited } = useContext(EditorContext);
  const recipe = "recipe" in source ? source.recipe.key : null;
  const template = "template" in source ? source.template : null;
  const templateName = template?.name ?? "";
  const titleId = useId();
  const subjectId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const running = useRef(false);

  const [fields, setFields] = useState<EditField[]>([]);
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  const [busy, setBusy] = useState<Busy | null>("preview");
  const [report, setReport] = useState<MassReport | null>(null);
  const [undone, setUndone] = useState<UndoOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);

  const byKey = useMemo(() => new Map(fields.map((field) => [field.key, field] as const)), [fields]);
  const applied = report !== null;

  useModal(dialog, busy === null, onClose);

  // The recipe is worked out as soon as the dialog opens: there is nothing to fill in first.
  useEffect(() => {
    alive.current = true;
    dialog.current?.focus();
    const planned = recipe === null ? planTemplate(templateName, uid) : planRecipe(recipe, uid);
    Promise.all([fieldTable(entity), planned]).then(
      ([table, planned]) => {
        if (alive.current) {
          setFields(table);
          setPreview(planned);
          setBusy(null);
        }
      },
      (e) => {
        if (alive.current) {
          setError(describeError(e));
          setBusy(null);
        }
      },
    );
    return () => {
      alive.current = false;
    };
  }, [entity, recipe, templateName, uid]);

  // A disabled control cannot keep focus: when a call is over, focus that was lost with it goes to the outcome, or
  // back to the dialog.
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
    (applied ? result.current : box)?.focus();
  }, [busy, applied]);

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

  const apply = () =>
    preview !== null &&
    preview.changes > 0 &&
    run("apply", async () => {
      try {
        const done = await applyTemplate(preview.id);
        // The game has changed: the lists, the profile and the change log read it again.
        if (done.applied > 0) {
          onEdited();
        }
        if (alive.current) {
          setReport(done);
          setUndone(null);
        }
      } catch (e) {
        // The plan is gone or out of date: what is listed is no longer what Apply would write, so it goes, and the
        // recipe is opened again for a new one.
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

  const shown = (field: EditField | undefined, stored: number) =>
    valueText(field, field ? shownValue(field, stored) : stored);
  const left = preview === null ? 0 : preview.skipped.length + preview.left.length;
  const canUndo = report !== null && report.applied > 0 && (undone === null || undone.problems.length > 0);
  const applyTitle =
    preview === null || preview.changes === 0 ? massEditText.applyNothing : massEditText.applyTitle(preview.changes);
  const stepField = { heal: "injuries", keepPlaying: "retirement" } as const;
  const unmet = preview?.unmet ?? [];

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
        className="modal mass-dialog recipe-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subjectId}
        aria-busy={busy !== null || undefined}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id={titleId}>{recipe === null ? templateName : recipeName(recipe)}</h2>
          <p id={subjectId} className="mass-scope">
            {name}
          </p>
          <p className="mass-scope-note recipe-note">
            {recipe === null ? template && templateLine(template, byKey) : recipeNote(recipe)}
          </p>
        </header>

        <div className="modal-body">
          {busy === "preview" && (
            <p className="muted" role="status">
              {text.working}
            </p>
          )}
          {/* A live region that is always there, so that it is read out when the preview fills it. */}
          <p className="mass-summary" role="status">
            {preview === null
              ? ""
              : unmet.length > 0
                ? templateText.notFor(name)
                : text.summary(preview.changes, preview.kept.length, left)}
          </p>
          {unmet.length > 0 && (
            <ul className="recipe-unmet">
              {unmet.map((condition) => (
                <li key={`${condition.field}:${condition.atLeast}:${condition.atMost}`}>
                  {templateText.unmet(
                    conditionText(condition, entity, byKey),
                    condition.value === null
                      ? profileText.none
                      : condition.field === "age"
                        ? formatNumber(condition.value)
                        : valueText(
                            byKey.get(condition.field),
                            byKey.get(condition.field)?.kind === "i32"
                              ? shownValue(byKey.get(condition.field)!, condition.value)
                              : condition.value,
                          ),
                  )}
                </li>
              ))}
            </ul>
          )}
          {preview !== null && preview.changes > 0 && (
            <div className="mass-listing">
              <div className="mass-table-wrap" role="region" aria-label={recipe === null ? templateText.tableLabel : text.tableLabel} tabIndex={0}>
                <table className="grid mass-grid mass-changes recipe-changes">
                  <thead>
                    <tr>
                      <th>{massEditText.columns.field}</th>
                      <th>{massEditText.columns.change}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* The steps on the game's own lists first, as they are written first. */}
                    {preview.heals !== null && (
                      <tr>
                        <td>{fieldLabel("player", "injuries")}</td>
                        <td className="change-value">{valueChange(formatNumber(preview.heals), formatNumber(0))}</td>
                      </tr>
                    )}
                    {preview.keepsPlaying !== null && (
                      <tr>
                        <td>{fieldLabel("player", "retirement")}</td>
                        <td className="change-value">
                          {preview.keepsPlaying.retires === null
                            ? changesText.keptPlaying(null)
                            : valueChange(formatDate(preview.keepsPlaying.retires), profileText.none)}
                        </td>
                      </tr>
                    )}
                    {preview.rows.map((row) => {
                      const field = byKey.get(row.field);
                      return (
                        <tr key={row.field}>
                          <td>{fieldLabel(entity, row.field)}</td>
                          {/* An attribute is stored on a finer scale than it is shown: the hover text has the stored
                              values. */}
                          <td
                            className="change-value"
                            title={isStoredFiner(field) ? changesText.stored(valueChange(row.old, row.new)) : undefined}
                          >
                            {valueChange(shown(field, row.old), shown(field, row.new))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {preview !== null && preview.kept.length > 0 && (
            <details className="mass-skipped">
              <summary>{text.keptHeading(preview.kept.length)}</summary>
              <div className="mass-table-wrap" role="region" aria-label={text.keptLabel} tabIndex={0}>
                <table className="grid mass-grid recipe-changes">
                  <thead>
                    <tr>
                      <th>{massEditText.columns.field}</th>
                      <th>{text.valueColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.kept.map((kept) => (
                      <tr key={kept.field}>
                        <td>{fieldLabel(entity, kept.field)}</td>
                        <td className="change-value">{shown(byKey.get(kept.field), kept.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          {preview !== null && left > 0 && (
            // Open from the start: there are few of them, and why a step does nothing is what the reader wants to know.
            <details className="mass-skipped" open>
              <summary>{massEditText.skippedHeading(left)}</summary>
              <div className="mass-table-wrap" role="region" aria-label={recipe === null ? templateText.leftLabel : text.leftLabel} tabIndex={0}>
                <table className="grid mass-grid recipe-changes">
                  <thead>
                    <tr>
                      <th>{massEditText.columns.field}</th>
                      <th>{massEditText.columns.reason}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.left.map((step) => (
                      <tr key={step.step}>
                        <td>{fieldLabel("player", stepField[step.step])}</td>
                        <td className="reason">
                          {describeError({ code: step.code, params: step.params, message: step.reason })}
                        </td>
                      </tr>
                    ))}
                    {preview.skipped.map((skipped) => (
                      <tr key={skipped.field}>
                        <td>{fieldLabel(entity, skipped.field)}</td>
                        <td className="reason">
                          {describeError({ code: skipped.code, params: skipped.params, message: skipped.reason })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </div>

        {/* What the last Apply or Undo did: outside the scrolling body, so that it is always in view. */}
        <div
          ref={result}
          className="mass-result"
          role="status"
          aria-live="polite"
          tabIndex={applied || undone !== null ? 0 : -1}
        >
          {report !== null && (
            <>
              <p>{massEditText.applied(report.applied)}</p>
              <Problems
                lines={report.failed.map((failed) => `${fieldLabel(entity, failed.field)}: ${describeError(failed.error)}`)}
              />
            </>
          )}
          {undone !== null && (
            <>
              <p>{massEditText.undone(undone.undone)}</p>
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
          <span className="mass-foot-note">{applied || preview === null ? "" : massEditText.hint}</span>
          {canUndo && (
            <button
              type="button"
              className="mass-undo"
              disabled={busy !== null}
              data-tip={recipe === null ? templateText.undoTitle : text.undoTitle}
              onClick={() => void undo()}
            >
              {busy === "undo" ? massEditText.undoing : recipe === null ? templateText.undo : text.undo}
            </button>
          )}
          {!applied && preview !== null && (
            <button
              type="button"
              className="primary mass-apply"
              disabled={preview.changes === 0 || busy !== null}
              data-tip={applyTitle}
              onClick={() => void apply()}
            >
              {busy === "apply" ? massEditText.applying : massEditText.apply}
            </button>
          )}
          <button type="button" className="mass-close" disabled={busy !== null} onClick={onClose}>
            {massEditText.close}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** Lines of what went wrong; nothing when there are none. */
function Problems({ lines }: { lines: string[] }) {
  if (lines.length === 0) {
    return null;
  }
  return (
    <ul className="edit-problems mass-problems">
      {lines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );
}
