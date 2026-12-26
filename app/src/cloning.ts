// Copying values from one player to another, whole or in part, and from several players at once: the physique of one,
// the technique of another. Which values make up each group, and what each would be, worked out from what the game
// holds for the player and for those he is copied from. Nothing here reads or writes the game (see `CloneDialog`).

import { abilityAttributes, ABILITY_RANGE, POSITION_ROLES, suggestAbility, type AbilityParts } from "./abilityFit";
import { FEET, GOALKEEPING, HIDDEN, MENTAL, PHYSICAL, TECHNICAL } from "./playerAttributes";
import type { EditField, FieldValues } from "./types";

/** What can be copied by itself, in the order the dialog lists it. */
export const CLONE_GROUPS = [
  "technical",
  "goalkeeping",
  "mental",
  "physical",
  "hidden",
  "personality",
  "ability",
  "positions",
  "feet",
  "traits",
] as const;

export type CloneGroup = (typeof CLONE_GROUPS)[number];

/** The groups a mix makes sense of: a trait is there or not. */
export const isMixed = (group: CloneGroup): boolean => group !== "traits";

const ATTRIBUTE_GROUP = new Map<string, CloneGroup>([
  // A goalkeeper's first touch and passing are technical attributes too: they go with those.
  ...GOALKEEPING.map((key) => [key, "goalkeeping"] as [string, CloneGroup]),
  ...TECHNICAL.map((key) => [key, "technical"] as [string, CloneGroup]),
  ...MENTAL.map((key) => [key, "mental"] as [string, CloneGroup]),
  ...PHYSICAL.map((key) => [key, "physical"] as [string, CloneGroup]),
  ...HIDDEN.map((key) => [key, "hidden"] as [string, CloneGroup]),
  ...FEET.map((key) => [key, "feet"] as [string, CloneGroup]),
]);

/** The group the field `key` of a player goes with; null for one that is not copied (his club, his contract...). */
export function cloneGroup(key: string): CloneGroup | null {
  if (key === "current_ability" || key === "potential_ability") {
    return "ability";
  }
  const dot = key.indexOf(".");
  const [kind, name] = [key.slice(0, dot), key.slice(dot + 1)];
  switch (kind) {
    case "attribute":
      return ATTRIBUTE_GROUP.get(name) ?? null;
    case "personality":
      return "personality";
    case "position":
      return "positions";
    case "trait":
      return "traits";
    default:
      return null;
  }
}

/** One group to copy: from whom, and how much of him: 100 is his value, 40 is 40% of his and 60% of the player's own. */
export interface CloneChoice {
  group: CloneGroup;
  source: number;
  share: number;
}

/** What a copy would write to one field, as stored. */
export interface CloneRow {
  field: string;
  group: CloneGroup;
  old: number;
  new: number;
}

/**
 * The value between `own` and `other`, `share` percent of the way to the other. A yes or no, a code from a list and a
 * potential the game has yet to settle (a negative number stands for a range) have nothing between them: the one that
 * weighs more is taken.
 */
export function mix(field: EditField, own: number, other: number, share: number): number {
  const whole = field.kind === "flag" || field.choices !== null || (field.key === "potential_ability" && (own < 0 || other < 0));
  if (whole) {
    return share >= 50 ? other : own;
  }
  const between = Math.round(own + ((other - own) * share) / 100);
  return Math.min(field.max, Math.max(field.min, between));
}

/** What the choices would write to the player whose values are `own`: only the values that change. */
export function clonePlan(
  fields: readonly EditField[],
  own: FieldValues,
  choices: readonly CloneChoice[],
  sources: ReadonlyMap<number, FieldValues>,
): CloneRow[] {
  const chosen = new Map(choices.map((choice) => [choice.group, choice]));
  const rows: CloneRow[] = [];
  for (const field of fields) {
    const group = cloneGroup(field.key);
    const choice = group === null ? undefined : chosen.get(group);
    const old = own[field.key];
    const other = choice === undefined ? undefined : sources.get(choice.source)?.[field.key];
    if (group === null || choice === undefined || old === undefined || other === undefined) {
      continue;
    }
    const next = mix(field, old, other, choice.share);
    if (next !== old) {
      rows.push({ field: field.key, group, old, new: next });
    }
  }
  return rows;
}

/** A player's values as the ability sum reads them; null when one it needs is not there. */
export function abilityParts(values: FieldValues): AbilityParts | null {
  const attributes: Record<string, number> = {};
  const positions: Record<string, number> = {};
  for (const key of abilityAttributes()) {
    const value = values[`attribute.${key}`];
    if (value === undefined) {
      return null;
    }
    attributes[key] = value;
  }
  for (const key of Object.keys(POSITION_ROLES)) {
    const value = values[`position.${key}`];
    if (value === undefined) {
      return null;
    }
    positions[key] = value;
  }
  return { attributes, positions };
}

/** The current ability that fits the player once `rows` are written, and whether the game holds that much. */
export interface AbilityAfter {
  suggested: number;
  /** Whether his attributes are worth more than the most the game holds. */
  over: boolean;
}

/** The ability the attributes, feet and positions fit after `rows`, going by the ability the player has now. */
export function abilityAfter(own: FieldValues, rows: readonly Pick<CloneRow, "field" | "new">[]): AbilityAfter | null {
  const ability = own.current_ability;
  const before = abilityParts(own);
  const after = abilityParts({ ...own, ...Object.fromEntries(rows.map((row) => [row.field, row.new])) });
  if (ability === undefined || before === null || after === null) {
    return null;
  }
  const fit = suggestAbility(ability, before, after);
  return fit === null ? null : { suggested: fit.suggested, over: Math.round(fit.fitted) > ABILITY_RANGE.max };
}

/**
 * The rows that set the current ability to `ability`, and raise a potential below it to it: the game has no player
 * above his potential.
 */
export function abilityRows(own: FieldValues, ability: number): CloneRow[] {
  const rows: CloneRow[] = [];
  const current = own.current_ability;
  const potential = own.potential_ability;
  if (current !== undefined && current !== ability) {
    rows.push({ field: "current_ability", group: "ability", old: current, new: ability });
  }
  if (potential !== undefined && potential >= 0 && potential < ability) {
    rows.push({ field: "potential_ability", group: "ability", old: potential, new: ability });
  }
  return rows;
}
