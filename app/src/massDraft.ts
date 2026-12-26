// What the form of changes holds and what it stands for, a template (see `ChangesForm`, which the mass edit and the
// templates share). No React here: the form only draws it.

import { valueText } from "./editDraft";
import { isoFromNumber, numberFromIso, shownRange, shownValue, storedValue } from "./editing";
import { describeError } from "./format";
import {
  editText,
  fieldLabel,
  massEditText,
  templateText,
  type AttributeKey,
  type StaffAttributeKey,
} from "./labels";
import type {
  BatchUndo,
  EditField,
  Entity,
  LoggedChange,
  Template,
  TemplateChange,
  TemplateCondition,
  TemplateListStep,
  TemplateStep,
} from "./types";

/** Most changes the form adds; a template with more keeps and shows them all. */
export const MAX_ROWS = 30;

/** Most conditions a template holds. */
export const MAX_CONDITIONS = 10;

/** Most players, staff or clubs one mass edit takes: the limit of `plan_mass_edit`, which refuses more. */
export const MASS_LIMIT = 10_000;

/** What a row does to its field or group: what the operation select holds, and the key of the change it makes. */
export type OperationKind = "set" | "add" | "percent" | "atLeast" | "atMost" | "addYears";

/** The values a Scale takes, as typed: a whole percent of the value the game has now. */
export const PERCENT_RANGE = { min: 1, max: 1000 };

/** The years an Add years moves a date, either way: `MOST_YEARS` in `mass.rs`. */
export const YEARS_RANGE = { min: -50, max: 50 };

/** The ages a condition takes. */
export const AGE_RANGE = { min: 14, max: 60 };

/**
 * The operations the select offers for `field`, in order: a date is set or moved by years, a number anything else. A
 * yes-or-no or a pick from a list has no floor and no ceiling.
 */
export function operationKinds(field: EditField): readonly OperationKind[] {
  if (field.kind === "date") {
    return ["set", "addYears"];
  }
  return field.choices !== null || field.max - field.min <= 1
    ? ["set", "add", "percent"]
    : ["set", "add", "percent", "atLeast", "atMost"];
}

// What a row changes ---------------------------------------------------------------------------------------------------

/** The groups of attributes a step can name, as `templates.rs` names them; clubs have none. */
export const PLAYER_GROUPS = ["technical", "goalkeeping", "mental", "physical"] as const;
export const STAFF_GROUPS = ["coaching", "mental", "knowledge", "medical"] as const;
export const groupsOf = (entity: Entity): readonly string[] =>
  entity === "player" ? PLAYER_GROUPS : entity === "staff" ? STAFF_GROUPS : [];

/** The steps on the game's own lists, a player's only. */
export const actionsOf = (entity: Entity): readonly TemplateListStep[] =>
  entity === "player" ? ["heal", "keepPlaying"] : [];

/** What the field select of a row holds for a group of attributes and for a step on the game's lists. */
export const GROUP_TARGET = "group:";
export const ACTION_TARGET = "do:";

export const isAction = (target: string) => target.startsWith(ACTION_TARGET);

/**
 * The field a row's inputs go by: its own, or one of its group's attributes, which all take the same values. None for
 * an action, and for a field the table lacks.
 */
export function fieldOfTarget(
  entity: Entity,
  target: string,
  byKey: ReadonlyMap<string, EditField>,
): EditField | undefined {
  if (!target.startsWith(GROUP_TARGET)) {
    return byKey.get(target);
  }
  const group = target.slice(GROUP_TARGET.length) as FieldGroupId;
  const names = (entity === "staff" ? STAFF_ATTRIBUTE_GROUPS : PLAYER_ATTRIBUTE_GROUPS)[group];
  return names === undefined ? undefined : byKey.get(`attribute.${names[0]}`);
}

/** One row of the form, as typed. */
export interface StepDraft {
  /** Tells the rows apart across renders; it is not sent anywhere. */
  id: number;
  /** A field's key, `group:` and a group's name, or `do:` and an action's. */
  target: string;
  kind: OperationKind;
  /** The value input as typed: a number, or `YYYY-MM-DD` for the date of a Set; empty until something is typed. */
  text: string;
  /** The step as the template has it, while the row has not been changed: it is kept exactly. */
  step?: TemplateStep;
}

export type ConditionKind = "atLeast" | "atMost" | "between";

/** One condition of the form, as typed. */
export interface ConditionDraft {
  id: number;
  /** "age", or a field's key. */
  field: string;
  how: ConditionKind;
  /** The value; of Between, the least. */
  text: string;
  /** The most, of Between. */
  second: string;
  /** The condition as the template has it, while it has not been changed. */
  condition?: TemplateCondition;
}

/** What the form of changes holds. */
export interface TemplateDraft {
  rows: StepDraft[];
  only: ConditionDraft[];
  keepBetter: boolean;
}

export const EMPTY_DRAFT: TemplateDraft = { rows: [], only: [], keepBetter: false };

let lastId = 0;
/** A number no other row or condition has. */
export const newId = () => ++lastId;

/** A step the form cannot make: it is one line of text, which can only be removed. */
export const isFixedStep = (step: TemplateStep | undefined): boolean =>
  step !== undefined && !("do" in step) && (step.for !== undefined || "atLeastByAge" in step || "yearsAhead" in step);

export function targetOf(step: TemplateStep): string {
  if ("do" in step) {
    return ACTION_TARGET + step.do;
  }
  return "group" in step ? GROUP_TARGET + step.group : step.field;
}

/** What the input of `field` holds for `value`, as a template writes it: a date as a date, money as it is shown. */
function inputText(field: EditField | undefined, value: number): string {
  if (field?.kind === "date") {
    return isoFromNumber(value);
  }
  return String(field?.kind === "i32" ? shownValue(field, value) : value);
}

function stepDraft(entity: Entity, step: TemplateStep, byKey: ReadonlyMap<string, EditField>): StepDraft {
  const target = targetOf(step);
  const row: StepDraft = { id: newId(), target, kind: "set", text: "", step };
  if ("do" in step || isFixedStep(step)) {
    return row;
  }
  const field = fieldOfTarget(entity, target, byKey);
  if ("set" in step) {
    return { ...row, text: inputText(field, step.set) };
  }
  if ("stored" in step) {
    return { ...row, text: inputText(field, field ? shownValue(field, step.stored) : step.stored) };
  }
  if ("add" in step) {
    return { ...row, kind: "add", text: inputText(field, step.add) };
  }
  if ("percent" in step) {
    return { ...row, kind: "percent", text: String(step.percent) };
  }
  if ("atLeast" in step) {
    return { ...row, kind: "atLeast", text: inputText(field, step.atLeast) };
  }
  if ("atMost" in step) {
    return { ...row, kind: "atMost", text: inputText(field, step.atMost) };
  }
  return "addYears" in step ? { ...row, kind: "addYears", text: String(step.addYears) } : row;
}

function conditionDraft(condition: TemplateCondition, byKey: ReadonlyMap<string, EditField>): ConditionDraft {
  const { field: key, atLeast, atMost } = condition;
  const field = byKey.get(key);
  const how: ConditionKind = atLeast === undefined ? "atMost" : atMost === undefined ? "atLeast" : "between";
  return {
    id: newId(),
    field: key,
    how,
    text: inputText(field, atLeast ?? atMost ?? 0),
    second: how === "between" ? inputText(field, atMost ?? 0) : "",
    condition,
  };
}

/** What the form holds for `template`; `fields` is the field table of its kind of thing. */
export function draftOf(template: Template, fields: readonly EditField[]): TemplateDraft {
  const byKey = new Map(fields.map((field) => [field.key, field] as const));
  const entity = template.entity as Entity;
  return {
    rows: template.steps.map((step) => stepDraft(entity, step, byKey)),
    only: (template.only ?? []).map((condition) => conditionDraft(condition, byKey)),
    keepBetter: template.keepBetter === true,
  };
}

/** How the inputs of a row stand: the change they make, or why not. */
export type RowVerdict =
  | { ok: true; step: TemplateStep }
  /** `message` is why the input cannot be applied; null while it is still empty. */
  | { ok: false; message: string | null };

/** The whole number `text` holds; null when it is empty or anything else. */
function wholeNumber(text: string): number | null {
  const trimmed = text.trim();
  const value = Number(trimmed);
  // Adding zero turns a typed "-0" into 0.
  return trimmed !== "" && Number.isInteger(value) ? value + 0 : null;
}

/**
 * The amounts an Add takes, as typed (in the units the field is shown in): as many as the field's range is wide,
 * either way. A larger one would only push every value to the end of its range.
 */
export function addRange(field: EditField): { min: number; max: number } {
  const { min, max } = shownRange(field);
  return { min: min - max, max: max - min };
}

/** The numbers the value input of `field` takes for `kind`, as typed (not for the date of a Set). */
export function inputRange(field: EditField, kind: OperationKind): { min: number; max: number } {
  switch (kind) {
    case "add":
      return addRange(field);
    case "percent":
      return PERCENT_RANGE;
    case "addYears":
      return YEARS_RANGE;
    default:
      return shownRange(field);
  }
}

/**
 * The value of `field` that `text` stands for, as a template writes it: as the game shows it, and money in pounds
 * whatever currency it is typed in.
 */
function judgeValue(field: EditField, text: string): { value: number } | { message: string } {
  if (field.kind === "date") {
    const value = numberFromIso(text);
    return value !== null && value >= field.min && value <= field.max
      ? { value }
      : { message: editText.invalidDate(valueText(field, field.min), valueText(field, field.max)) };
  }
  const shown = wholeNumber(text);
  const { min, max } = shownRange(field);
  if (shown !== null && shown >= min && shown <= max) {
    return { value: field.kind === "i32" ? storedValue(field, shown) : shown };
  }
  return {
    message:
      field.kind === "i32"
        ? editText.invalidMoney(valueText(field, min), valueText(field, max))
        : field.scale === "percent"
          ? editText.invalidPercentage(valueText(field, min), valueText(field, max))
          : editText.invalid(min, max),
  };
}

/** What the row that does `kind` to `field` and holds `text` stands for. */
export function judgeRow(
  field: EditField,
  kind: OperationKind,
  text: string,
): { ok: true; change: TemplateChange } | { ok: false; message: string | null } {
  const empty = text.trim() === "";
  const ok = (change: TemplateChange) => ({ ok: true as const, change });
  // An empty input is not marked as wrong, only unusable.
  const invalid = (message: string) => ({ ok: false as const, message: empty ? null : message });

  if (!operationKinds(field).includes(kind)) {
    return invalid(field.kind === "date" ? massEditText.dateSetOnly : massEditText.yearsDateOnly);
  }
  switch (kind) {
    case "set":
    case "atLeast":
    case "atMost": {
      const judged = judgeValue(field, text);
      if ("message" in judged) {
        return invalid(judged.message);
      }
      const { value } = judged;
      return ok(kind === "set" ? { set: value } : kind === "atLeast" ? { atLeast: value } : { atMost: value });
    }
    case "add": {
      const amount = wholeNumber(text);
      const { min, max } = addRange(field);
      return amount !== null && amount >= min && amount <= max
        ? ok({ add: field.kind === "i32" ? storedValue(field, amount) : amount })
        : invalid(massEditText.invalidAdd(min, max));
    }
    case "percent": {
      const percent = wholeNumber(text);
      return percent !== null && percent >= PERCENT_RANGE.min && percent <= PERCENT_RANGE.max
        ? ok({ percent })
        : invalid(massEditText.invalidPercent(PERCENT_RANGE.min, PERCENT_RANGE.max));
    }
    case "addYears": {
      const years = wholeNumber(text);
      return years !== null && years >= YEARS_RANGE.min && years <= YEARS_RANGE.max
        ? ok({ addYears: years })
        : invalid(massEditText.invalidYears(YEARS_RANGE.min, YEARS_RANGE.max));
    }
  }
}

/** The step a row stands for: the template's own while the row has not been changed. */
export function judgeStep(entity: Entity, row: StepDraft, byKey: ReadonlyMap<string, EditField>): RowVerdict {
  if (row.step !== undefined) {
    return { ok: true, step: row.step };
  }
  if (isAction(row.target)) {
    return { ok: true, step: { do: row.target.slice(ACTION_TARGET.length) as TemplateListStep } };
  }
  const field = fieldOfTarget(entity, row.target, byKey);
  if (field === undefined) {
    return { ok: false, message: null };
  }
  const judged = judgeRow(field, row.kind, row.text);
  if (!judged.ok) {
    return judged;
  }
  const what = row.target.startsWith(GROUP_TARGET)
    ? { group: row.target.slice(GROUP_TARGET.length) }
    : { field: row.target };
  return { ok: true, step: { ...what, ...judged.change } };
}

export type ConditionVerdict = { ok: true; condition: TemplateCondition } | { ok: false; message: string | null };

export function judgeCondition(draft: ConditionDraft, byKey: ReadonlyMap<string, EditField>): ConditionVerdict {
  if (draft.condition !== undefined) {
    return { ok: true, condition: draft.condition };
  }
  const field = byKey.get(draft.field);
  const judge = (text: string): { value: number } | { message: string } => {
    if (draft.field !== "age") {
      return field ? judgeValue(field, text) : { message: "" };
    }
    const age = wholeNumber(text);
    return age !== null && age >= AGE_RANGE.min && age <= AGE_RANGE.max
      ? { value: age }
      : { message: editText.invalid(AGE_RANGE.min, AGE_RANGE.max) };
  };
  const texts = draft.how === "between" ? [draft.text, draft.second] : [draft.text];
  const values: number[] = [];
  for (const text of texts) {
    const judged = judge(text);
    if ("message" in judged) {
      return { ok: false, message: text.trim() === "" ? null : judged.message };
    }
    values.push(judged.value);
  }
  const [first, last] = values;
  if (draft.how === "between" && first > last) {
    return { ok: false, message: templateText.betweenOrder };
  }
  const condition: TemplateCondition = { field: draft.field };
  if (draft.how !== "atMost") {
    condition.atLeast = first;
  }
  if (draft.how !== "atLeast") {
    condition.atMost = draft.how === "between" ? last : first;
  }
  return { ok: true, condition };
}

/**
 * The template the form stands for, called `name`; null while a row or a condition cannot be applied, and without a
 * row. `fields` is the field table of `entity`.
 */
export function templateOf(
  draft: TemplateDraft,
  entity: Entity,
  name: string,
  fields: readonly EditField[],
): Template | null {
  const byKey = new Map(fields.map((field) => [field.key, field] as const));
  const steps = draft.rows.flatMap((row) => {
    const verdict = judgeStep(entity, row, byKey);
    return verdict.ok ? [verdict.step] : [];
  });
  const only = draft.only.flatMap((condition) => {
    const verdict = judgeCondition(condition, byKey);
    return verdict.ok ? [verdict.condition] : [];
  });
  if (steps.length === 0 || steps.length < draft.rows.length || only.length < draft.only.length) {
    return null;
  }
  return {
    name,
    entity,
    ...(only.length > 0 ? { only } : {}),
    ...(draft.keepBetter ? { keepBetter: true } : {}),
    steps,
  };
}

// The field select ---------------------------------------------------------------------------------------------------

/** A group of the field select; its name is in `massEditText.groups`. */
export type FieldGroupId = keyof typeof massEditText.groups;

/** The groups of each list's field select, in order. A field that belongs to none of them is in "other". */
const GROUP_ORDER: Record<Entity, readonly FieldGroupId[]> = {
  player: [
    "ability", "technical", "mental", "physical", "goalkeeping", "hidden", "feet", "positions", "personality",
    "reputation", "international", "contract", "health", "traits", "other",
  ],
  staff: ["ability", "coaching", "mental", "knowledge", "medical", "personality", "reputation", "contract", "other"],
  club: ["reputation", "facilities", "finances", "stadium", "other"],
};

/**
 * The attributes of each group of the player select. Unlike the profile, which shows first touch and passing under
 * Goalkeeping too, every attribute is in one group only: it is one entry of the select.
 */
const PLAYER_ATTRIBUTE_GROUPS: Partial<Record<FieldGroupId, readonly AttributeKey[]>> = {
  technical: [
    "corners", "crossing", "dribbling", "finishing", "first_touch", "free_kicks", "heading", "long_shots",
    "long_throws", "marking", "passing", "penalty_taking", "tackling", "technique",
  ],
  mental: [
    "aggression", "anticipation", "bravery", "composure", "concentration", "decisions", "determination", "flair",
    "leadership", "off_the_ball", "positioning", "teamwork", "vision", "work_rate",
  ],
  physical: ["acceleration", "agility", "balance", "jumping_reach", "natural_fitness", "pace", "stamina", "strength"],
  goalkeeping: [
    "aerial_reach", "command_of_area", "communication", "eccentricity", "handling", "kicking", "one_on_ones",
    "punching", "reflexes", "rushing_out", "throwing",
  ],
  hidden: ["consistency", "dirtiness", "important_matches", "injury_proneness", "versatility"],
  feet: ["left_foot", "right_foot"],
};

/** The same for the attributes of staff. */
const STAFF_ATTRIBUTE_GROUPS: Partial<Record<FieldGroupId, readonly StaffAttributeKey[]>> = {
  coaching: [
    "attacking", "defending", "fitness", "goalkeeping", "possession", "set_pieces", "tactical", "technical",
    "working_with_youngsters",
  ],
  mental: ["authority", "determination", "motivating", "people_management"],
  knowledge: [
    "data_analysis", "judging_ability", "judging_potential", "judging_staff", "negotiating", "tactical_knowledge",
  ],
  medical: ["physiotherapy", "sports_science"],
};

/** The group of the attribute `name` of players or of staff; none for a name no group has. */
function attributeGroup(entity: Entity, name: string): FieldGroupId | undefined {
  const groups = entity === "staff" ? STAFF_ATTRIBUTE_GROUPS : PLAYER_ATTRIBUTE_GROUPS;
  return (Object.keys(groups) as FieldGroupId[]).find((id) => (groups[id] as readonly string[]).includes(name));
}

/** The group of the field `key` in the select of `entity`; "other" for one the groups do not know. */
function groupOf(entity: Entity, key: string): FieldGroupId {
  const [prefix, name = ""] = key.split(".");
  let id: FieldGroupId | undefined;
  switch (prefix) {
    case "current_ability":
    case "potential_ability":
      id = "ability";
      break;
    case "attribute":
      id = attributeGroup(entity, name);
      break;
    case "position":
      id = "positions";
      break;
    case "personality":
    case "reputation":
    case "international":
    case "contract":
    case "facilities":
      id = prefix;
      break;
    case "finance":
      id = "finances";
      break;
    case "stadium":
      id = "stadium";
      break;
    case "trait":
      id = "traits";
      break;
    // What a player's Medical group in his profile has: his energy, match sharpness, jadedness and morale.
    case "condition":
    case "match_sharpness":
    case "jadedness":
    case "morale":
      id = "health";
      break;
  }
  return id !== undefined && GROUP_ORDER[entity].includes(id) ? id : "other";
}

/** One group of the field select and its fields, in the order of the field table. */
export interface FieldGroup {
  id: FieldGroupId;
  fields: EditField[];
}

/** `fields` sorted into the groups of the select of `entity`, in their order; a group without fields is left out. */
export function groupFields(entity: Entity, fields: readonly EditField[]): FieldGroup[] {
  const byGroup = new Map<FieldGroupId, EditField[]>();
  for (const field of fields) {
    const id = groupOf(entity, field.key);
    const group = byGroup.get(id);
    if (group === undefined) {
      byGroup.set(id, [field]);
    } else {
      group.push(field);
    }
  }
  return GROUP_ORDER[entity].flatMap((id) => {
    const group = byGroup.get(id);
    return group === undefined ? [] : [{ id, fields: group }];
  });
}

// Undo ---------------------------------------------------------------------------------------------------------------

/**
 * What to tell about the changes a batch undo could not take back: for each, who and which field when `log` has the
 * change, otherwise its number; then the game's reason.
 */
export function undoFailureLines(failed: BatchUndo["failed"], log: readonly LoggedChange[]): string[] {
  const byId = new Map(log.map((change) => [change.id, change] as const));
  return failed.map(({ id, error }) => {
    const change = byId.get(id);
    const who = change ? `${change.name} · ${fieldLabel(change.entity, change.field)}` : massEditText.changeNumber(id);
    return massEditText.undoFailure(who, describeError(error));
  });
}
