// The words of a template: what each of its steps and conditions says, as the templates' list, the dialog of one and
// the menus say them. The patterns are functions of the dictionaries, so that each language orders them its own way.

import { valueText } from "./editDraft";
import { shownValue } from "./editing";
import { formatNumber } from "./format";
import { fieldLabel, recipeText, templateText as text } from "./labels";
import type { EditEntity, EditField, Template, TemplateCondition, TemplateStep } from "./types";

/** The name of a recipe by its key, and the sentence that says what it does; a key the dictionary lacks is shown. */
export const recipeName = (key: string) => (recipeText.names as Partial<Record<string, string>>)[key] ?? key;
export const recipeNote = (key: string) => (recipeText.notes as Partial<Record<string, string>>)[key] ?? "";

type Fields = ReadonlyMap<string, EditField>;

/** A value a template writes, written out: it is as the game shows it, and money is in pounds. */
function worded(field: EditField | undefined, value: number): string {
  return valueText(field, field?.kind === "i32" ? shownValue(field, value) : value);
}

/** "+15" or "−2": what a step adds. */
function signed(field: EditField | undefined, amount: number): string {
  const size = Math.abs(amount);
  const words = field === undefined || field.choices !== null ? formatNumber(size) : worded(field, size);
  return `${amount < 0 ? "−" : "+"}${words}`;
}

export function stepText(step: TemplateStep, entity: EditEntity, fields: Fields): string {
  if ("do" in step) {
    return text.actionNames[step.do];
  }
  const groups: Partial<Record<string, string>> = text.groups;
  const what = "group" in step ? (groups[step.group] ?? step.group) : fieldLabel(entity, step.field);
  const subject = step.for === undefined ? what : text.words.forWho[step.for](what);
  // The attributes of a group are all on the same scale, and are numbers.
  const field = "group" in step ? undefined : fields.get(step.field);
  if ("set" in step) {
    return text.words.set(subject, worded(field, step.set));
  }
  if ("stored" in step) {
    return text.words.set(subject, valueText(field, field ? shownValue(field, step.stored) : step.stored));
  }
  if ("add" in step) {
    return text.words.add(subject, signed(field, step.add));
  }
  if ("percent" in step) {
    return text.words.percent(subject.replace(/[:：]$/, ""), formatNumber(step.percent));
  }
  if ("atLeast" in step) {
    return text.words.atLeast(subject, worded(field, step.atLeast));
  }
  if ("atMost" in step) {
    return text.words.atMost(subject, worded(field, step.atMost));
  }
  if ("atLeastByAge" in step) {
    const values = step.atLeastByAge.map(([, value]) => value);
    return text.words.byAge(subject, worded(field, Math.min(...values)), worded(field, Math.max(...values)));
  }
  if ("addYears" in step) {
    return text.words.addYears(subject, step.addYears);
  }
  return text.words.yearsAhead(subject, step.yearsAhead);
}

export function conditionText(condition: TemplateCondition, entity: EditEntity, fields: Fields): string {
  const age = condition.field === "age";
  const subject = age ? text.age : fieldLabel(entity, condition.field);
  const words = (value: number) => (age ? formatNumber(value) : worded(fields.get(condition.field), value));
  const { atLeast, atMost } = condition;
  if (atLeast !== undefined && atMost !== undefined) {
    return text.words.between(subject, words(atLeast), words(atMost));
  }
  return atLeast !== undefined
    ? text.words.atLeast(subject, words(atLeast))
    : text.words.atMost(subject, words(atMost ?? 0));
}

/** A template's conditions and changes in words, one after another. */
export function templateLine(template: Template, fields: Fields): string {
  return [
    ...(template.only ?? []).map((condition) => conditionText(condition, template.entity, fields)),
    ...template.steps.map((step) => stepText(step, template.entity, fields)),
  ].join(" · ");
}
