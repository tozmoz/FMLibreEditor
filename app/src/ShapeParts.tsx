// What the dialogs of Copy from players and Build a player share: the box itself, laid out as a recipe's, and writing
// their values as one batch with the button that takes it back.

import { useContext, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { applyValues, changeLog, undoBatch } from "./editing";
import { describeError } from "./format";
import { changesText, fieldLabel, massEditText, recipeText, shapingText } from "./labels";
import { undoFailureLines } from "./massDraft";
import type { FieldEdit, LoggedChange, MassReport } from "./types";
import { useModal } from "./useModal";
import { EditorContext } from "./useProfileEditing";

/** What the dialog says about the undo: how many changes were taken back, and the ones that could not be. */
interface UndoOutcome {
  undone: number;
  problems: string[];
}

export interface ShapeWrite {
  /** What a call is under way for, while one is. */
  busy: "apply" | "undo" | null;
  /** What was written, until it is undone. */
  report: MassReport | null;
  undone: UndoOutcome | null;
  error: string | null;
  setError: (error: string | null) => void;
  apply: (edits: FieldEdit[]) => void;
  undo: () => void;
}

/**
 * Writes values to the player `uid` and undoes them, one call at a time. `onUndone` is called once all of it is taken
 * back: the dialog then reads the player's values again.
 */
export function useShapeWrite(uid: number, onUndone: () => void): ShapeWrite {
  const { onEdited } = useContext(EditorContext);
  const [busy, setBusy] = useState<ShapeWrite["busy"]>(null);
  const [report, setReport] = useState<MassReport | null>(null);
  const [undone, setUndone] = useState<UndoOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = async (what: "apply" | "undo", task: () => Promise<void>) => {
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

  const apply = (edits: FieldEdit[]) =>
    void run("apply", async () => {
      const done = await applyValues("player", uid, edits);
      // The game has changed: the lists, the profile and the change log read it again.
      if (done.applied > 0) {
        onEdited();
      }
      if (alive.current) {
        setReport(done);
        setUndone(null);
      }
    });

  const undo = () => {
    if (report === null) {
      return;
    }
    void run("undo", async () => {
      const done = await undoBatch(report.batch);
      if (done.undone > 0) {
        onEdited();
      }
      // The failures only have the numbers of the changes: the log names them.
      let log: LoggedChange[] = [];
      if (done.failed.length > 0) {
        log = await changeLog().catch(() => []);
      }
      if (alive.current) {
        setUndone({ undone: done.undone, problems: undoFailureLines(done.failed, log) });
        if (done.failed.length === 0) {
          setReport(null);
          onUndone();
        }
      }
    });
  };

  return { busy, report, undone, error, setError, apply, undo };
}

interface ShapeDialogProps {
  className: string;
  title: string;
  /** The player written to. */
  name: string;
  note?: string;
  write: ShapeWrite;
  /** The main button, which writes `edits`; nothing to write disables it. */
  action: { label: string; busyLabel: string; edits: FieldEdit[] };
  onClose: () => void;
  children: ReactNode;
}

export function ShapeDialog({ className, title, name, note, write, action, onClose, children }: ShapeDialogProps) {
  const { busy, report, undone, error } = write;
  const titleId = useId();
  const subjectId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const applied = report !== null;

  useModal(dialog, busy === null, onClose);
  useEffect(() => dialog.current?.focus(), []);
  useFocusAfter(busy !== null, applied || undone !== null ? result : dialog, dialog);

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
        className={`modal mass-dialog recipe-dialog ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subjectId}
        aria-busy={busy !== null || undefined}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <p id={subjectId} className="mass-scope">
            {name}
          </p>
          {note && <p className="mass-scope-note">{note}</p>}
        </header>

        <div className="modal-body">{children}</div>

        {/* What the last write or Undo did: outside the scrolling body, so that it is always in view. */}
        <div
          ref={result}
          className="mass-result"
          role="status"
          aria-live="polite"
          tabIndex={applied || undone !== null ? 0 : -1}
        >
          {report !== null && (
            <>
              <p>{shapingText.written(report.applied)}</p>
              <Lines
                lines={report.failed.map((failed) => `${fieldLabel("player", failed.field)}: ${describeError(failed.error)}`)}
              />
            </>
          )}
          {undone !== null && (
            <>
              <p>{massEditText.undone(undone.undone)}</p>
              <Lines lines={undone.problems} />
            </>
          )}
        </div>
        {error !== null && (
          <div className="banner mass-error" role="alert">
            {error}
          </div>
        )}

        <footer className="modal-foot">
          <span className="mass-foot-note">{applied ? "" : massEditText.hint}</span>
          {report !== null && report.applied > 0 && (
            <button type="button" className="mass-undo" disabled={busy !== null} onClick={write.undo}>
              {busy === "undo" ? massEditText.undoing : changesText.undo}
            </button>
          )}
          {!applied && (
            <button
              type="button"
              className="primary mass-apply"
              disabled={action.edits.length === 0 || busy !== null}
              data-tip={
                action.edits.length === 0 ? massEditText.applyNothing : massEditText.applyTitle(action.edits.length)
              }
              onClick={() => write.apply(action.edits)}
            >
              {busy === "apply" ? action.busyLabel : action.label}
            </button>
          )}
          <button type="button" className="mass-close" disabled={busy !== null} onClick={onClose}>
            {applied ? massEditText.close : recipeText.cancel}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/**
 * A disabled control cannot keep focus: once `busy` is over, focus that was lost with it goes to `target`, unless it
 * is still on something in `box`.
 */
function useFocusAfter(busy: boolean, target: RefObject<HTMLElement | null>, box: RefObject<HTMLElement | null>) {
  const was = useRef(false);
  useEffect(() => {
    const before = was.current;
    was.current = busy;
    if (!before || busy) {
      return;
    }
    const active = document.activeElement;
    if (active !== box.current && box.current?.contains(active) && !active?.matches(":disabled")) {
      return;
    }
    target.current?.focus();
  }, [busy, target, box]);
}

/** Lines of what went wrong; nothing when there are none. */
function Lines({ lines }: { lines: string[] }) {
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
