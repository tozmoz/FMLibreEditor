// The form of changes, which the mass edit and the templates share: a row for each change (a field, a group of
// attributes or a step on the game's lists), conditions on whom they are for, and whether better values stay. It is
// controlled: it gets a draft and says what the draft becomes. What a draft holds and stands for is in `massDraft.ts`.
// Start from, the line that fills the form with a template or a recipe, is here too.

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { isoFromNumber, recipes, templates } from "./editing";
import { currencySymbol } from "./format";
import { editText, fieldLabel, massEditText as text, templateText } from "./labels";
import {
  ACTION_TARGET,
  actionsOf,
  AGE_RANGE,
  fieldOfTarget,
  GROUP_TARGET,
  groupFields,
  groupsOf,
  inputRange,
  isAction,
  isFixedStep,
  judgeCondition,
  judgeStep,
  MAX_CONDITIONS,
  MAX_ROWS,
  newId,
  operationKinds,
  type ConditionDraft,
  type ConditionKind,
  type FieldGroup,
  type OperationKind,
  type StepDraft,
  type TemplateDraft,
} from "./massDraft";
import { recipeName, stepText } from "./templateWords";
import type { EditField, Entity, RecipeInfo, Template, TemplateListStep } from "./types";

// Start from ------------------------------------------------------------------------------------------------------------

/** The user's templates and the recipes there are for `entity`: what a form can start from. */
export function useStarts(entity: Entity): { saved: Template[]; offered: RecipeInfo[] } {
  const [starts, setStarts] = useState<{ of: Entity; saved: Template[]; offered: RecipeInfo[] } | null>(null);
  useEffect(() => {
    let current = true;
    // Neither is needed to fill the form in by hand: one that cannot be read is only not offered.
    Promise.all([
      templates(entity).catch((): Template[] => []),
      recipes().catch((): RecipeInfo[] => []),
    ]).then(([saved, all]) => {
      if (current) {
        const offered = all.filter((recipe) => recipe.template.entity === entity);
        setStarts({ of: entity, saved: saved.filter((template) => template.entity === entity), offered });
      }
    });
    return () => {
      current = false;
    };
  }, [entity]);
  return starts?.of === entity ? starts : { saved: [], offered: [] };
}

interface StartFromProps {
  saved: readonly Template[];
  offered: readonly RecipeInfo[];
  disabled?: boolean;
  /** Called with the template to fill the form with; null for Nothing. */
  onPick: (template: Template | null) => void;
}

/** The select a form starts from; nothing at all without a template and a recipe. */
export function StartFrom({ saved, offered, disabled, onPick }: StartFromProps) {
  const [value, setValue] = useState("");
  if (saved.length === 0 && offered.length === 0) {
    return null;
  }
  const pick = (next: string) => {
    setValue(next);
    const name = next.slice(2);
    onPick(
      next.startsWith("t:")
        ? (saved.find((template) => template.name === name) ?? null)
        : (offered.find((recipe) => recipe.key === name)?.template ?? null),
    );
  };
  return (
    <label className="mass-start shape-fields">
      <span>{templateText.startFrom}</span>
      <select name="start" value={value} disabled={disabled} onChange={(e) => pick(e.currentTarget.value)}>
        <option value="">{templateText.nothing}</option>
        {saved.length > 0 && (
          <optgroup label={templateText.mine}>
            {saved.map((template) => (
              <option key={template.name} value={`t:${template.name}`}>
                {template.name}
              </option>
            ))}
          </optgroup>
        )}
        {offered.length > 0 && (
          <optgroup label={templateText.recipes}>
            {offered.map((recipe) => (
              <option key={recipe.key} value={`r:${recipe.key}`}>
                {recipeName(recipe.key)}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}

// The form --------------------------------------------------------------------------------------------------------------

/** A row for the first field no other row has; null when there is none left. */
export function freshRow(fields: readonly EditField[], used: ReadonlySet<string>): StepDraft | null {
  const free = fields.find((field) => field.mass && !used.has(field.key));
  return free === undefined ? null : { id: newId(), target: free.key, kind: "set", text: "" };
}

interface ChangesFormProps {
  entity: Entity;
  /** The field table of the entity; the selects offer those a mass edit may change. */
  fields: readonly EditField[];
  draft: TemplateDraft;
  onChange: (draft: TemplateDraft) => void;
  /** What stands at the end of the line of Add a field. */
  children?: ReactNode;
}

export function ChangesForm({ entity, fields, draft, onChange, children }: ChangesFormProps) {
  const root = useRef<HTMLDivElement>(null);
  // A selector for the control that takes focus once the next render is on screen (e.g. the new row's field select).
  const pendingFocus = useRef<string | null>(null);
  const byKey = useMemo(() => new Map(fields.map((field) => [field.key, field] as const)), [fields]);
  const { rows, only, keepBetter } = draft;
  const used = new Set(rows.map((row) => row.target));

  useEffect(() => {
    if (pendingFocus.current !== null) {
      root.current?.querySelector<HTMLElement>(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });

  const setRows = (next: StepDraft[]) => onChange({ ...draft, rows: next });
  const setOnly = (next: ConditionDraft[]) => onChange({ ...draft, only: next });
  // A row that is changed is no longer the template's own step.
  const change = (id: number, edit: Partial<StepDraft>) =>
    setRows(rows.map((row) => (row.id === id ? { ...row, ...edit, step: undefined } : row)));

  const setTarget = (row: StepDraft, target: string) => {
    if (isAction(target)) {
      change(row.id, { target, kind: "set", text: "" });
      return;
    }
    // An operation the new field does not offer becomes Set, and between a date and a number the text does not carry
    // over.
    const field = fieldOfTarget(entity, target, byKey);
    const wasDate = fieldOfTarget(entity, row.target, byKey)?.kind === "date";
    const kind = field === undefined || operationKinds(field).includes(row.kind) ? row.kind : "set";
    change(row.id, { target, kind, text: wasDate === (field?.kind === "date") ? row.text : "" });
  };

  const addRow = () => {
    const row = freshRow(fields, used);
    if (row === null || rows.length >= MAX_ROWS) {
      return;
    }
    setRows([...rows, row]);
    pendingFocus.current = `[data-row="${row.id}"] select`;
  };

  const removeRow = (id: number) => {
    const index = rows.findIndex((row) => row.id === id);
    const neighbour = rows[index + 1] ?? rows[index - 1];
    if (neighbour === undefined) {
      return;
    }
    setRows(rows.filter((row) => row.id !== id));
    pendingFocus.current = `[data-row="${neighbour.id}"] :is(select, button)`;
  };

  // What a condition can look at: his age, which clubs have none of, and every value but the traits.
  const conditionGroups = groupFields(
    entity,
    fields.filter((field) => field.mass),
  ).filter((group) => group.id !== "traits");
  const firstCondition = entity === "club" ? conditionGroups[0]?.fields[0]?.key : "age";

  const addCondition = () => {
    if (firstCondition === undefined || only.length >= MAX_CONDITIONS) {
      return;
    }
    const id = newId();
    setOnly([...only, { id, field: firstCondition, how: "atMost", text: "", second: "" }]);
    pendingFocus.current = `[data-condition="${id}"] select`;
  };

  return (
    <div ref={root} className="changes-form">
      {only.length > 0 && (
        <div className="mass-conditions">
          <p className="mass-scope-note">{templateText.onlyThose}</p>
          {only.map((condition, index) => (
            <ConditionRow
              key={condition.id}
              entity={entity}
              position={index + 1}
              draft={condition}
              byKey={byKey}
              groups={conditionGroups}
              onChange={(next) =>
                setOnly(only.map((other) => (other.id === condition.id ? { ...next, condition: undefined } : other)))
              }
              onRemove={() => {
                setOnly(only.filter((other) => other.id !== condition.id));
                pendingFocus.current = ".mass-add-condition";
              }}
            />
          ))}
        </div>
      )}
      <div className="mass-rows">
        {only.length > 0 && <p className="mass-scope-note">{text.fieldsLabel}</p>}
        {rows.map((row, index) => (
          <OperationRow
            key={row.id}
            entity={entity}
            position={index + 1}
            draft={row}
            byKey={byKey}
            fields={fields}
            used={used}
            canRemove={rows.length > 1}
            onTarget={(target) => setTarget(row, target)}
            // The same number means something else for another operation: it is typed again.
            onKind={(kind) => change(row.id, { kind, text: "" })}
            onText={(typed) => change(row.id, { text: typed })}
            onRemove={() => removeRow(row.id)}
          />
        ))}
      </div>
      <div className="mass-form-foot">
        <button
          type="button"
          className="mass-add"
          disabled={rows.length >= MAX_ROWS}
          data-tip={rows.length >= MAX_ROWS ? text.addFieldFull(MAX_ROWS) : undefined}
          onClick={addRow}
        >
          <PlusIcon />
          {text.addField}
        </button>
        <button
          type="button"
          className="mass-add mass-add-condition"
          disabled={only.length >= MAX_CONDITIONS}
          onClick={addCondition}
        >
          <PlusIcon />
          {templateText.addCondition}
        </button>
        {children}
      </div>
      <label className="mass-keep" data-tip={templateText.keepBetterTip}>
        <input
          type="checkbox"
          checked={keepBetter}
          onChange={(e) => onChange({ ...draft, keepBetter: e.currentTarget.checked })}
        />
        {templateText.keepBetter}
      </label>
    </div>
  );
}

const PlusIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M10 4v12M4 10h12" />
  </svg>
);

function RemoveButton({ label, title, disabled, onClick }: RemoveProps) {
  return (
    <button
      type="button"
      className="icon-button mass-remove"
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="m5 5 10 10M15 5 5 15" />
      </svg>
    </button>
  );
}

interface RemoveProps {
  label: string;
  title: string;
  disabled?: boolean;
  onClick: () => void;
}

interface ValueInputProps {
  field: EditField | undefined;
  kind: OperationKind;
  value: string;
  label: string;
  /** The id of the note that says why the value cannot be applied; none while it can. */
  noteId: string | undefined;
  hover?: string;
  /** The range of a value that is no field's: an age. */
  range?: { min: number; max: number };
  onChange: (value: string) => void;
}

/** A value's input, with the units around it; a date is set in a date input, anything else is a number. */
function ValueInput({ field, kind, value, label, noteId, hover, range: given, onChange }: ValueInputProps) {
  const date = field?.kind === "date" && kind !== "addYears";
  const range = given ?? (field ? inputRange(field, kind) : { min: 0, max: 0 });
  // As wide as the longest number it takes, a minus sign included.
  const digits = Math.max(String(range.min).length, String(range.max).length);
  return (
    <>
      {field?.kind === "i32" && kind !== "percent" && (
        <span className="mass-unit" aria-hidden="true">
          {currencySymbol}
        </span>
      )}
      <input
        className={noteId === undefined ? "mass-input mass-value" : "mass-input mass-value invalid"}
        style={date ? undefined : ({ "--digits": digits } as CSSProperties)}
        type={date ? "date" : "number"}
        min={date ? isoFromNumber(field.min) : range.min}
        max={date ? isoFromNumber(field.max) : range.max}
        step={date ? undefined : 1}
        placeholder={
          date
            ? undefined
            : kind === "add" || kind === "addYears"
              ? text.amountHint(range.max)
              : text.rangeHint(range.min, range.max)
        }
        value={value}
        aria-label={label}
        aria-invalid={noteId !== undefined || undefined}
        aria-describedby={noteId}
        data-tip={hover}
        onChange={(e) => onChange(e.currentTarget.value)}
        // A wheel turned over the focused input would change its value: let go of it, so the dialog scrolls instead.
        onWheel={(e) => e.currentTarget.blur()}
      />
      {/* A Set or an Add of a percentage (energy, match sharpness) is typed in percent. */}
      {field?.scale === "percent" && kind !== "percent" && (
        <span className="mass-unit" aria-hidden="true">
          {editText.percent}
        </span>
      )}
    </>
  );
}

interface OperationRowProps {
  entity: Entity;
  /** The row's place in the list, from 1. */
  position: number;
  draft: StepDraft;
  byKey: ReadonlyMap<string, EditField>;
  fields: readonly EditField[];
  /** What the rows change already: a select offers its own and those no other row has. */
  used: ReadonlySet<string>;
  canRemove: boolean;
  onTarget: (target: string) => void;
  onKind: (kind: OperationKind) => void;
  onText: (text: string) => void;
  onRemove: () => void;
}

/** One change: what to change, what to do with it, and the value; an input that cannot be applied is marked. */
function OperationRow(props: OperationRowProps) {
  const { entity, position, draft, byKey, fields, used, canRemove, onTarget, onKind, onText, onRemove } = props;
  const noteId = useId();
  const remove = (
    <RemoveButton
      label={text.remove}
      title={canRemove ? text.remove : text.removeLast}
      disabled={!canRemove}
      onClick={onRemove}
    />
  );
  const group = { role: "group", "aria-label": text.row(position), "data-row": draft.id };
  if (draft.step !== undefined && isFixedStep(draft.step)) {
    return (
      <div className="mass-row mass-row-fixed" {...group}>
        <span className="mass-fixed">{stepText(draft.step, entity, byKey)}</span>
        {remove}
      </div>
    );
  }

  const offered = (target: string) => target === draft.target || !used.has(target);
  const wholeGroups = groupsOf(entity).filter((name) => offered(GROUP_TARGET + name));
  const actions = actionsOf(entity).filter((name) => offered(ACTION_TARGET + name));
  const groups = groupFields(
    entity,
    fields.filter((field) => field.key === draft.target || (field.mass && !used.has(field.key))),
  );
  const groupNames: Partial<Record<string, string>> = templateText.groups;
  const field = fieldOfTarget(entity, draft.target, byKey);
  const verdict = judgeStep(entity, draft, byKey);
  // The template's own step is taken as it is.
  const message = verdict.ok ? null : verdict.message;
  const kinds = field === undefined ? [] : operationKinds(field);
  const hover =
    draft.kind === "percent"
      ? text.percentTitle
      : draft.kind === "add"
        ? field?.scale === "percent"
          ? text.addPointsTitle
          : text.addTitle
        : draft.kind === "addYears"
          ? text.addYearsTitle
          : undefined;

  return (
    <div className="mass-row" {...group}>
      <select
        className="mass-field"
        aria-label={text.field}
        value={draft.target}
        onChange={(e) => onTarget(e.currentTarget.value)}
      >
        {wholeGroups.length > 0 && (
          <optgroup label={templateText.wholeGroups}>
            {wholeGroups.map((name) => (
              <option key={name} value={GROUP_TARGET + name}>
                {groupNames[name] ?? name}
              </option>
            ))}
          </optgroup>
        )}
        {actions.length > 0 && (
          <optgroup label={templateText.actions}>
            {actions.map((name: TemplateListStep) => (
              <option key={name} value={ACTION_TARGET + name}>
                {templateText.actionNames[name]}
              </option>
            ))}
          </optgroup>
        )}
        {groups.map((shown) => (
          <optgroup key={shown.id} label={text.groups[shown.id]}>
            {shown.fields.map((other) => (
              <option key={other.key} value={other.key}>
                {fieldLabel(entity, other.key)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>

      {!isAction(draft.target) && field !== undefined && (
        <>
          <select
            className="mass-op"
            aria-label={text.operation}
            value={draft.kind}
            onChange={(e) => onKind(e.currentTarget.value as OperationKind)}
          >
            {/* A template may do what the select does not offer: it still says what. */}
            {(kinds.includes(draft.kind) ? kinds : [...kinds, draft.kind]).map((kind) => (
              <option key={kind} value={kind}>
                {text.operations[kind]}
              </option>
            ))}
          </select>

          <span className="mass-value-cell">
            <ValueInput
              field={field}
              kind={draft.kind}
              value={draft.text}
              label={text.values[draft.kind]}
              noteId={message === null ? undefined : noteId}
              hover={hover}
              onChange={onText}
            />
            {draft.kind === "percent" && (
              <span className="mass-unit" data-tip={text.percentTitle}>
                {text.ofCurrent}
              </span>
            )}
            {draft.kind === "addYears" && (
              <span className="mass-unit" data-tip={text.addYearsTitle}>
                {text.years}
              </span>
            )}
          </span>
        </>
      )}

      {remove}

      {message !== null && (
        <p id={noteId} className="mass-note">
          {message}
        </p>
      )}
    </div>
  );
}

const CONDITION_KINDS: readonly ConditionKind[] = ["atLeast", "atMost", "between"];

interface ConditionRowProps {
  entity: Entity;
  position: number;
  draft: ConditionDraft;
  byKey: ReadonlyMap<string, EditField>;
  groups: FieldGroup[];
  onChange: (draft: ConditionDraft) => void;
  onRemove: () => void;
}

/** One condition: what it looks at, how, and the value or the two ends. */
function ConditionRow({ entity, position, draft, byKey, groups, onChange, onRemove }: ConditionRowProps) {
  const noteId = useId();
  const age = draft.field === "age";
  const field = byKey.get(draft.field);
  const verdict = judgeCondition(draft, byKey);
  const message = verdict.ok ? null : verdict.message;
  const value = {
    field: age ? undefined : field,
    kind: "set" as const,
    noteId: message === null ? undefined : noteId,
    range: age ? AGE_RANGE : undefined,
  };
  const listed = groups.some((group) => group.fields.some((other) => other.key === draft.field));

  return (
    <div
      className="mass-row mass-condition"
      role="group"
      aria-label={templateText.conditionRow(position)}
      data-condition={draft.id}
    >
      <select
        className="mass-condition-field"
        aria-label={text.field}
        value={draft.field}
        onChange={(e) => onChange({ ...draft, field: e.currentTarget.value, text: "", second: "" })}
      >
        {entity !== "club" && <option value="age">{templateText.age}</option>}
        {!age && !listed && <option value={draft.field}>{fieldLabel(entity, draft.field)}</option>}
        {groups.map((group) => (
          <optgroup key={group.id} label={text.groups[group.id]}>
            {group.fields.map((other) => (
              <option key={other.key} value={other.key}>
                {fieldLabel(entity, other.key)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <select
        className="mass-condition-how"
        aria-label={templateText.howLabel}
        value={draft.how}
        onChange={(e) => onChange({ ...draft, how: e.currentTarget.value as ConditionKind })}
      >
        {CONDITION_KINDS.map((how) => (
          <option key={how} value={how}>
            {templateText.how[how]}
          </option>
        ))}
      </select>
      <span className="mass-value-cell">
        <ValueInput
          {...value}
          value={draft.text}
          label={draft.how === "between" ? templateText.least : text.values.set}
          onChange={(typed) => onChange({ ...draft, text: typed })}
        />
        {draft.how === "between" && (
          <>
            <span className="mass-unit" aria-hidden="true">
              –
            </span>
            <ValueInput
              {...value}
              value={draft.second}
              label={templateText.most}
              onChange={(typed) => onChange({ ...draft, second: typed })}
            />
          </>
        )}
      </span>
      <RemoveButton label={templateText.removeCondition} title={templateText.removeCondition} onClick={onRemove} />
      {message !== null && (
        <p id={noteId} className="mass-note">
          {message}
        </p>
      )}
    </div>
  );
}
