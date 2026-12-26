// Copy from players: the values of up to four players, group by group and whole or in part, onto the one whose profile
// it was opened from. What would be written is listed before anything is, as one batch that Undo takes back.

import { useEffect, useMemo, useRef, useState } from "react";
import { abilityAfter, abilityRows, CLONE_GROUPS, clonePlan, isMixed, type CloneGroup, type CloneRow } from "./cloning";
import { valueText } from "./editDraft";
import { isStoredFiner, readValues, shownValue } from "./editing";
import { fieldTable } from "./fieldTables";
import { describeError, formatNumber, formatPercent } from "./format";
import {
  changesText,
  fieldLabel,
  massEditText,
  profileText,
  recipeText,
  shapingText as text,
  valueChange,
} from "./labels";
import { PersonFace, PICTURE_SIZE } from "./Picture";
import { isGoalkeeper } from "./playerAttributes";
import { PlayerSearch } from "./PlayerSearch";
import { ShapeDialog, useShapeWrite } from "./ShapeParts";
import type { EditField, FieldValues, PlayerDetails, PlayerSummary } from "./types";

/** The most players copied from at once. */
const MOST_SOURCES = 4;

/** A player copied from; his values are null while they are read. */
interface Source {
  uid: number;
  name: string;
  clubUid: number | null;
  values: FieldValues | null;
}

interface Choice {
  on: boolean;
  /** The player picked for the group; null for the first one. */
  source: number | null;
  share: number;
}

const groupNames = (): Record<CloneGroup, string> => ({
  technical: profileText.technical,
  goalkeeping: profileText.goalkeeping,
  mental: profileText.mental,
  physical: profileText.physical,
  hidden: profileText.hidden,
  personality: profileText.personality,
  ability: massEditText.groups.ability,
  positions: profileText.positions,
  feet: profileText.feet,
  traits: profileText.traits,
});

interface CloneDialogProps {
  player: PlayerDetails;
  onClose: () => void;
}

export function CloneDialog({ player, onClose }: CloneDialogProps) {
  const uid = player.uid;
  const goalkeeper = isGoalkeeper(player);
  const groups = CLONE_GROUPS.filter((group) => group !== "goalkeeping" || goalkeeper);
  const [fields, setFields] = useState<EditField[]>([]);
  const [own, setOwn] = useState<FieldValues | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [choices, setChoices] = useState(() => {
    const start: CloneGroup[] = [goalkeeper ? "goalkeeping" : "technical", "mental", "physical"];
    return Object.fromEntries(
      CLONE_GROUPS.map((group) => [group, { on: start.includes(group), source: null, share: 100 }]),
    ) as Record<CloneGroup, Choice>;
  });
  const [fit, setFit] = useState(true);
  // Counted up to read the player's values again after an undo.
  const [reading, setReading] = useState(0);
  const write = useShapeWrite(uid, () => setReading((n) => n + 1));
  const { setError } = write;
  const pickBox = useRef<HTMLDivElement>(null);
  // Where focus goes once a chip is gone or the search is: the chip's button at this place, or the search.
  const focusChip = useRef<number | null>(null);

  useEffect(() => {
    let current = true;
    Promise.all([fieldTable("player"), readValues("player", uid)]).then(
      ([table, values]) => {
        if (current) {
          setFields(table);
          setOwn(values);
        }
      },
      (e) => current && setError(describeError(e)),
    );
    return () => {
      current = false;
    };
  }, [uid, reading, setError]);

  useEffect(() => {
    const at = focusChip.current;
    if (at === null) {
      return;
    }
    focusChip.current = null;
    const buttons = pickBox.current?.querySelectorAll<HTMLElement>(".compare-chip button");
    const next = buttons?.[Math.min(at, buttons.length - 1)] ?? pickBox.current?.querySelector("input");
    next?.focus();
  }, [sources.length]);

  const pick = (picked: PlayerSummary) => {
    if (picked.uid === uid || sources.some((source) => source.uid === picked.uid) || sources.length >= MOST_SOURCES) {
      return;
    }
    const added = { uid: picked.uid, name: picked.name, clubUid: picked.clubUid, values: null };
    setSources((now) => [...now, added]);
    setError(null);
    // With the last place taken the search goes, and focus with it.
    if (sources.length === MOST_SOURCES - 1) {
      focusChip.current = MOST_SOURCES - 1;
    }
    readValues("player", picked.uid).then(
      (values) => setSources((now) => now.map((s) => (s.uid === picked.uid ? { ...s, values } : s))),
      (e) => {
        setError(describeError(e));
        setSources((now) => now.filter((s) => s.uid !== picked.uid));
      },
    );
  };

  const remove = (at: number) => {
    const gone = sources[at].uid;
    focusChip.current = at;
    setSources(sources.filter((source) => source.uid !== gone));
    setChoices(
      (now) =>
        Object.fromEntries(
          Object.entries(now).map(([group, choice]) => [
            group,
            choice.source === gone ? { ...choice, source: null } : choice,
          ]),
        ) as Record<CloneGroup, Choice>,
    );
  };

  const choose = (group: CloneGroup, change: Partial<Choice>) =>
    setChoices((now) => ({ ...now, [group]: { ...now[group], ...change } }));

  const byKey = useMemo(() => new Map(fields.map((field) => [field.key, field] as const)), [fields]);
  const ready = own !== null && sources.length > 0 && sources.every((source) => source.values !== null);
  const sourceOf = (group: CloneGroup) => sources.find((s) => s.uid === choices[group].source) ?? sources[0];

  const shown = (field: EditField | undefined, stored: number) =>
    valueText(field, field ? shownValue(field, stored) : stored);

  // What the ticked groups change, as the game shows it: a stored step it would not show is left alone.
  const planned = ready
    ? clonePlan(
        fields,
        own,
        groups
          .filter((group) => choices[group].on)
          .map((group) => ({
            group,
            source: sourceOf(group).uid,
            share: isMixed(group) ? choices[group].share : 100,
          })),
        new Map(sources.map((source) => [source.uid, source.values ?? {}])),
      ).filter((row) => {
        const field = byKey.get(row.field);
        return field !== undefined && shownValue(field, row.old) !== shownValue(field, row.new);
      })
    : [];
  const after = ready && !choices.ability.on && planned.length > 0 ? abilityAfter(own, planned) : null;
  const offered = after !== null && after.suggested !== own?.current_ability ? after : null;
  const rows: CloneRow[] = [...(offered && fit && own ? abilityRows(own, offered.suggested) : []), ...planned];
  // A potential is raised before the ability that needs it.
  const edits = [...rows]
    .sort((a, b) => Number(b.field === "potential_ability") - Number(a.field === "potential_ability"))
    .map((row) => ({ field: row.field, value: row.new }));

  const names = groupNames();
  const applied = write.report !== null;
  const locked = applied || write.busy !== null;

  return (
    <ShapeDialog
      className="clone-dialog"
      title={text.copyTitle}
      name={player.name}
      write={write}
      action={{ label: text.copy, busyLabel: text.copying, edits }}
      onClose={onClose}
    >
      <fieldset className="mass-fields shape-fields" disabled={locked}>
        <div ref={pickBox} className="clone-pick">
          {sources.length > 0 && (
            <ul className="compare-chips" aria-label={text.sources}>
              {sources.map((source, at) => (
                <li key={source.uid} className="compare-chip">
                  <PersonFace
                    uid={source.uid}
                    name={source.name}
                    size={PICTURE_SIZE.rowFace}
                    shirt
                    club={source.clubUid}
                  />
                  <span className="compare-chip-name">{source.name}</span>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={text.remove(source.name)}
                    onClick={() => remove(at)}
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="m5 5 10 10M15 5 5 15" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {sources.length < MOST_SOURCES && <PlayerSearch label={text.search} placeholder={text.search} onPick={pick} />}
        </div>

        {sources.length > 0 && (
          <table className="grid mass-grid clone-groups">
            <thead>
              <tr>
                <th>{text.group}</th>
                <th>{text.from}</th>
                <th data-tip={text.shareNote}>{text.share}</th>
                <th className="num">{text.changes}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => {
                const choice = choices[group];
                return (
                  <tr key={group} data-group={group}>
                    <td>
                      <label className="clone-group">
                        <input
                          type="checkbox"
                          checked={choice.on}
                          onChange={(e) => choose(group, { on: e.currentTarget.checked })}
                        />
                        <span>{names[group]}</span>
                      </label>
                    </td>
                    <td>
                      {sources.length === 1 ? (
                        sources[0].name
                      ) : (
                        <select
                          aria-label={text.sourceFor(names[group])}
                          value={sourceOf(group).uid}
                          disabled={!choice.on}
                          onChange={(e) => choose(group, { source: Number(e.currentTarget.value) })}
                        >
                          {sources.map((source) => (
                            <option key={source.uid} value={source.uid}>
                              {source.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>
                      {isMixed(group) && (
                        <span className="clone-share">
                          <input
                            type="range"
                            min={10}
                            max={100}
                            step={10}
                            value={choice.share}
                            disabled={!choice.on}
                            aria-label={text.shareOf(names[group])}
                            aria-valuetext={formatPercent(choice.share)}
                            data-tip={text.shareNote}
                            onChange={(e) => choose(group, { share: Number(e.currentTarget.value) })}
                          />
                          <span aria-hidden="true">{formatPercent(choice.share)}</span>
                        </span>
                      )}
                    </td>
                    <td className="num">
                      {choice.on && ready ? formatNumber(planned.filter((row) => row.group === group).length) : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {offered && (
          <label className="clone-fit" data-tip={text.fitNote}>
            <input type="checkbox" checked={fit} onChange={(e) => setFit(e.currentTarget.checked)} />
            <span>{text.fit(offered.suggested)}</span>
          </label>
        )}
        {after?.over && <p className="note">{text.over}</p>}
      </fieldset>

      {sources.length > 0 && !ready && write.error === null && (
        <p className="muted" role="status">
          {recipeText.working}
        </p>
      )}
      {ready && (
        <details className="mass-skipped clone-preview" open>
          <summary>{text.preview}</summary>
          {rows.length === 0 ? (
            <p className="muted" role="status">
              {text.nothing}
            </p>
          ) : (
            <div className="mass-table-wrap" role="region" aria-label={text.preview} tabIndex={0}>
              <table className="grid mass-grid recipe-changes template-changes">
                <thead>
                  <tr>
                    <th>{massEditText.columns.field}</th>
                    <th>{recipeText.templateNow}</th>
                    <th>{recipeText.templateAfter}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const field = byKey.get(row.field);
                    const stored = isStoredFiner(field) ? changesText.stored(valueChange(row.old, row.new)) : undefined;
                    return (
                      <tr key={row.field} data-field={row.field}>
                        <td>{fieldLabel("player", row.field)}</td>
                        <td className="change-value" title={stored}>
                          {shown(field, row.old)}
                        </td>
                        <td className="change-value" title={stored}>
                          {shown(field, row.new)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </details>
      )}
    </ShapeDialog>
  );
}
