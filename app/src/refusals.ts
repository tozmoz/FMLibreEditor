// The people an action on many could not change, as lines of text.

import { describeError } from "./format";
import { massEditText, squadText } from "./labels";
import type { MassReport } from "./types";

/** Most refusals the lines list. */
const SHOWN = 5;

export function refusalLines(failed: MassReport["failed"]): string[] {
  const lines = failed.slice(0, SHOWN).map(({ name, error }) => squadText.refused(name, describeError(error)));
  return failed.length > SHOWN ? [...lines, massEditText.more(failed.length - SHOWN)] : lines;
}
