// Freezing single values (see `freezer.rs`): a rule as text, and the rules that hold the values of the profile on show,
// which its attribute rows mark with a lock.

import { createContext, useEffect, useMemo, useState } from "react";
import { attributeRules } from "./editing";
import { formatDate } from "./format";
import { intlLocale } from "./i18n";
import { freezerText as text } from "./labels";
import type { RuleRow } from "./types";

/** What a rule holds a value to, as text: "does not get worse", "stays 15", "12 to 15". */
export function ruleText({ kind, at, least, most }: RuleRow): string {
  if (kind === "keep") {
    return text.ruleKeep;
  }
  if (kind === "exact") {
    return text.ruleExact(at ?? 0);
  }
  if (least != null && most != null) {
    return text.ruleBoth(least, most);
  }
  return least != null ? text.ruleLeast(least) : text.ruleMost(most ?? 0);
}

/** "until 30 Jun 2034", "ended 30 Jun 2034" once it is over; null for a rule for good. */
export function untilText({ until, ended }: RuleRow): string | null {
  return until === null ? null : (ended ? text.ended : text.untilDay)(formatDate(until));
}

/** The note of a rule's lock: "Does not get worse · until 30 Jun 2034". */
export function ruleNote(rule: RuleRow): string {
  const said = ruleText(rule);
  const until = untilText(rule);
  return [said.charAt(0).toLocaleUpperCase(intlLocale) + said.slice(1), until].filter(Boolean).join(" · ");
}

/** The rules that hold values of the profile around the reader now, by field; null where nothing marks them. */
export const HeldRulesContext = createContext<ReadonlyMap<string, RuleRow> | null>(null);

/**
 * The rules that hold values of the player or member of staff `uid` now, by field: read once, and again whenever
 * `details` is, as his profile reads it again after every change.
 */
export function useHeldRules(entity: "player" | "staff", uid: number, details: unknown): ReadonlyMap<string, RuleRow> {
  const [rows, setRows] = useState<{ uid: number; rows: RuleRow[] } | null>(null);
  useEffect(() => {
    let current = true;
    attributeRules(entity, uid).then(
      (read) => current && setRows({ uid, rows: read }),
      () => current && setRows(null),
    );
    return () => {
      current = false;
    };
  }, [entity, uid, details]);
  return useMemo(
    () =>
      new Map(
        (rows?.uid === uid ? rows.rows : []).filter((rule) => !rule.ended).map((rule) => [rule.field, rule] as const),
      ),
    [rows, uid],
  );
}
