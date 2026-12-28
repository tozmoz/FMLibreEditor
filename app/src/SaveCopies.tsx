// The copy of the save's file the app makes before the first change of a connection (see `save_copies.rs`): the word
// that it is being made, as the change waits for it; the notice where none was made, which lets the user go on; and the
// dialog with its settings, opened from the settings menu.

import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { call, inTauri } from "./api";
import { describeError } from "./format";
import { appearanceText, appText, saveCopyText as text } from "./labels";
import type { SaveCopies, SaveCopyStatus } from "./types";
import { useModal } from "./useModal";

/** The event the Rust side tells how the copy goes by; the browser preview sends it to the window. */
export const SAVE_COPY_EVENT = "save-copy";

/** How long the word of a copy made stays. */
const MADE_MS = 6000;

/** How many copies of a career can be kept. */
const KEPT = [1, 2, 3, 5, 10, 20];

/**
 * How the copy of this connection's save goes; null before the first change, and once its word was put away. After a
 * reload of the window, only what is still to be told is asked for.
 */
export function useSaveCopy() {
  const [status, setStatus] = useState<SaveCopyStatus | null>(null);
  useEffect(() => {
    let gone = false;
    let heard = false;
    const hear = (next: SaveCopyStatus | null) => {
      heard = true;
      if (!gone) {
        setStatus(next);
      }
    };
    let stop: () => void;
    if (inTauri) {
      const listening = listen<SaveCopyStatus | null>(SAVE_COPY_EVENT, (event) => hear(event.payload));
      stop = () => void listening.then((unlisten) => unlisten());
    } else {
      const heardHere = (event: Event) => hear((event as CustomEvent<SaveCopyStatus | null>).detail);
      window.addEventListener(SAVE_COPY_EVENT, heardHere);
      stop = () => window.removeEventListener(SAVE_COPY_EVENT, heardHere);
    }
    call<SaveCopies>("save_copies").then(
      (copies) => {
        if (!gone && !heard && copies.status?.state !== "made") {
          setStatus(copies.status);
        }
      },
      () => undefined,
    );
    return () => {
      gone = true;
      stop();
    };
  }, []);
  const dismiss = useCallback(() => setStatus(null), []);
  return { status, dismiss };
}

interface SaveCopyProps {
  status: SaveCopyStatus | null;
  onDismiss: () => void;
}

/** While the copy is made, and for a few seconds once it was: what the first change waits for. */
export function SaveCopyToast({ status, onDismiss }: SaveCopyProps) {
  const state = status?.state;
  useEffect(() => {
    if (state !== "made") {
      return;
    }
    const timer = window.setTimeout(onDismiss, MADE_MS);
    return () => window.clearTimeout(timer);
  }, [state, onDismiss]);
  if (state !== "copying" && state !== "made") {
    return null;
  }
  return (
    <div className="written-notice save-copy-toast" role="status">
      <span>{state === "copying" ? text.copying : text.made}</span>
    </div>
  );
}

/** Why no copy was made; null where one was, or is being made. */
function whyNone(status: SaveCopyStatus | null): string | null {
  switch (status?.state) {
    case "notKnown":
    case "notSaved":
    case "cloud":
      return text[status.state];
    case "failed":
      return status.reason === "notAllowed" || status.reason === "other"
        ? text[status.reason](status.detail ?? "")
        : text[status.reason];
    default:
      return null;
  }
}

/** Where no copy of the save was made: why, and that the changes go ahead without one. */
export function SaveCopyNotice({ status, onDismiss }: SaveCopyProps) {
  const why = whyNone(status);
  if (why === null) {
    return null;
  }
  return (
    <div className="save-changed-notice" role="alert">
      <div className="compatibility-text">
        <strong>{text.none}</strong>
        <p>
          {why} {text.goesOn}
        </p>
      </div>
      <span className="update-actions">
        <button type="button" onClick={onDismiss}>
          {appText.refrozen.dismiss}
        </button>
      </span>
    </div>
  );
}

/** Whether copies are made, how many are kept, and the button that opens their folder. A choice applies at once. */
export function SaveCopiesDialog({ onClose }: { onClose: () => void }) {
  const base = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState<SaveCopies | null>(null);
  const [error, setError] = useState<string | null>(null);
  useModal(dialog, true, onClose);

  useEffect(() => {
    dialog.current?.focus();
    call<SaveCopies>("save_copies").then(setCopies, (e) => setError(describeError(e)));
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(describeError(e));
    }
  };
  const choose = (on: boolean, keep: number) =>
    void run(async () => setCopies(await call<SaveCopies>("set_save_copies", { on, keep })));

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
        className="modal appearance-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${base}-title`}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id={`${base}-title`}>{text.title}</h2>
        </header>
        <div className="modal-body">
          <div className="name-field">
            <label className="freeze-toggle">
              <input
                type="checkbox"
                checked={copies?.on ?? false}
                disabled={copies === null}
                aria-describedby={`${base}-note`}
                onChange={(event) => copies && choose(event.currentTarget.checked, copies.keep)}
              />
              {text.on}
            </label>
            <p id={`${base}-note`} className="name-hint">
              {text.note}
            </p>
          </div>
          <div className="name-field">
            <label htmlFor={`${base}-keep`}>{text.keep}</label>
            <select
              id={`${base}-keep`}
              value={copies?.keep ?? ""}
              disabled={copies === null || !copies.on}
              aria-describedby={`${base}-keep-note`}
              onChange={(event) => copies && choose(copies.on, Number(event.currentTarget.value))}
            >
              {[...new Set([...KEPT, ...(copies ? [copies.keep] : [])])]
                .sort((a, b) => a - b)
                .map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
            </select>
            <p id={`${base}-keep-note`} className="name-hint">
              {text.keepNote}
            </p>
          </div>
          <div className="name-field">
            <button type="button" className="save-copies-open" onClick={() => void run(() => call("open_save_copies"))}>
              {text.openFolder}
            </button>
            <p className="name-hint">{text.goBack}</p>
          </div>
          {error && <p className="update-error">{error}</p>}
        </div>
        <footer className="modal-foot">
          <span className="move-foot-note" />
          <button type="button" onClick={onClose}>
            {appearanceText.close}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
