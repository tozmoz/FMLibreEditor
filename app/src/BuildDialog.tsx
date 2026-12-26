// Build a player: new attributes, positions, feet and abilities for the one whose profile it was opened from, shaped as
// the game's own players of a position are (see `builder.ts`). The result follows the form; Apply writes it as one
// batch that Undo takes back.

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAppearance } from "./appearance";
import { buildPlayer, PLAYER_TYPES, tellingAttributes, type BuildRequest, type PlayerType } from "./builder";
import {
  dateFromNumber,
  numberFromDate,
  plusYears,
  readValues,
  shownValue,
  typicalAttributes,
} from "./editing";
import { fieldTable } from "./fieldTables";
import { describeError, formatNumber } from "./format";
import {
  ATTRIBUTE_LABELS,
  massEditText,
  PERSONALITY_TYPE_LABELS,
  playerListText,
  positionLabel,
  profileText,
  recipeText,
  scoutingText,
  shapingText as text,
} from "./labels";
import {
  FIRST_NEWGEN_UID,
  typesFor,
  valuesFor,
  type PersonalityType,
  type PersonalityValues,
} from "./personality";
import { GOALKEEPING, MENTAL, PHYSICAL, TECHNICAL } from "./playerAttributes";
import { LOWER_IS_BETTER, RatingGroup, type RatingRow } from "./ProfileParts";
import { roleName } from "./ScoutParts";
import { ShapeDialog, useShapeWrite } from "./ShapeParts";
import type { EditField, FieldEdit, FieldValues, Phase, PlayerDetails, TypicalShape } from "./types";
import { EditorContext } from "./useProfileEditing";

/** The positions he can be built for, in the game's order. */
const POSITIONS = ["gk", "dl", "dc", "dr", "wbl", "wbr", "dm", "ml", "mc", "mr", "aml", "amc", "amr", "st"];
const PHASES: readonly Phase[] = ["inPossession", "outOfPossession"];
const FEET_CHOICES = ["left", "right", "both"] as const;
/** The values of the personality type kept with his personality, not his attributes. */
const PERSONALITY_KEYS = [
  "ambition",
  "loyalty",
  "pressure",
  "professionalism",
  "sportsmanship",
  "temperament",
] as const;
/** The most strengths, and the most weaknesses. */
const MOST_CHOSEN = 5;
/** The least the weaker foot is rated for a player to start as two-footed. */
const BOTH_FROM = 15;
/** How long the form rests before the game is asked about it. */
const ASK_AFTER_MS = 200;

/** The whole number typed, within `min` and `max`; null otherwise. */
function typed(value: string, min: number, max: number): number | null {
  const number = Number(value);
  return value.trim() !== "" && Number.isInteger(number) && number >= min && number <= max ? number : null;
}

/** The game's answer, with what it was asked. */
interface Answer {
  position: string;
  ability: number;
  age: number | null;
  shape: TypicalShape | null;
}

interface BuildDialogProps {
  player: PlayerDetails;
  onClose: () => void;
}

export function BuildDialog({ player, onClose }: BuildDialogProps) {
  const uid = player.uid;
  const { gameDate } = useContext(EditorContext);
  useAppearance();

  // Where the form starts: the player as he was when the dialog opened.
  const [start] = useState(() => {
    const rating = (key: string) => player.positionRatings[key] ?? 0;
    const left = player.attributes.left_foot?.value ?? 1;
    const right = player.attributes.right_foot?.value ?? 1;
    const ability = Math.max(1, player.currentAbility);
    return {
      age: player.age,
      position: POSITIONS.reduce((best, key) => (rating(key) > rating(best) ? key : best), POSITIONS[0]),
      ability,
      // A potential the game has yet to settle is a negative number: he starts at what he is.
      potential: Math.max(ability, player.potentialAbility),
      foot: Math.min(left, right) >= BOTH_FROM ? "both" : left > right ? "left" : "right",
      weak: Math.min(left, right),
    } as const;
  });

  const [ageText, setAge] = useState(start.age === null ? "" : String(start.age));
  const [position, setPosition] = useState<string>(start.position);
  const [role, setRole] = useState("");
  const [abilityText, setAbility] = useState(String(start.ability));
  const [potentialText, setPotential] = useState(String(start.potential));
  const [type, setType] = useState<PlayerType>("balanced");
  const [foot, setFoot] = useState<BuildRequest["strongFoot"]>(start.foot);
  const [weakText, setWeak] = useState(String(start.weak));
  const [personality, setPersonality] = useState<PersonalityType | "">("");
  const [strengths, setStrengths] = useState<string[]>([]);
  const [weaknesses, setWeaknesses] = useState<string[]>([]);
  const [seed, setSeed] = useState(1);
  const [fields, setFields] = useState<EditField[]>([]);
  const [own, setOwn] = useState<FieldValues | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [reading, setReading] = useState(0);
  const write = useShapeWrite(uid, () => setReading((n) => n + 1));
  const { setError } = write;

  const age = typed(ageText, 14, 50);
  const ageFits = age !== null || (ageText === "" && start.age === null);
  const ability = typed(abilityText, 1, 200);
  const potential = typed(potentialText, 1, 200);
  const weak = typed(weakText, 1, 20);
  const valid = ageFits && ability !== null && potential !== null && (foot === "both" || weak !== null);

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

  // What players like the one asked for look like, once the form rests.
  useEffect(() => {
    if (ability === null || !ageFits) {
      return;
    }
    let current = true;
    const timer = window.setTimeout(() => {
      typicalAttributes(uid, position, ability, age).then(
        (shape) => current && setAnswer({ position, ability, age, shape }),
        (e) => current && setError(describeError(e)),
      );
    }, ASK_AFTER_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [uid, position, ability, age, ageFits, setError]);

  const byKey = useMemo(() => new Map(fields.map((field) => [field.key, field] as const)), [fields]);
  const shape = answer?.shape ?? null;
  const upToDate = answer !== null && answer.position === position && answer.ability === ability && answer.age === age;
  const roles = shape?.roles ?? [];
  const chosenRole = roles.find((r) => `${r.phase}:${r.key}` === role);
  const telling = shape && answer ? tellingAttributes(shape, answer.position) : [];
  const stands = strengths.filter((key) => telling.includes(key));
  const lacks = weaknesses.filter((key) => telling.includes(key));
  const person = { age: age ?? start.age ?? 0, newgen: player.madeByGame ?? uid >= FIRST_NEWGEN_UID };
  const types = typesFor(person).sort((a, b) => PERSONALITY_TYPE_LABELS[a].localeCompare(PERSONALITY_TYPE_LABELS[b]));
  const chosenType = personality !== "" && types.includes(personality) ? personality : "";

  const shown = (key: string, stored: number) => {
    const field = byKey.get(`attribute.${key}`);
    return field ? shownValue(field, stored) : stored;
  };

  // The player built, and the personality values the chosen type needs.
  let built = null;
  let wanted: PersonalityValues | null = null;
  if (shape && answer && own && fields.length > 0) {
    const request: BuildRequest = {
      position: answer.position,
      ability: answer.ability,
      roleKey: chosenRole?.keyAttributes ?? [],
      roleOther: chosenRole?.otherAttributes ?? [],
      type,
      strengths: stands,
      weaknesses: lacks,
      strongFoot: foot,
      weakFoot: weak ?? start.weak,
      seed,
    };
    built = buildPlayer(shape, request);
    if (chosenType !== "") {
      const { determination = 0, leadership = 0 } = built.attributes;
      const values = Object.fromEntries(PERSONALITY_KEYS.map((key) => [key, own[`personality.${key}`] ?? 10]));
      wanted = valuesFor(
        chosenType,
        {
          ...(values as Record<(typeof PERSONALITY_KEYS)[number], number>),
          determination: shown("determination", determination),
          leadership: shown("leadership", leadership),
        },
        person,
      );
      if (wanted) {
        // Built again around the two that the type decides, so that all of it still fits the ability.
        const kept = (key: "determination" | "leadership", stored: number) =>
          shown(key, stored) === wanted![key] ? stored : wanted![key] * 5;
        built = buildPlayer(shape, {
          ...request,
          fixed: {
            determination: kept("determination", determination),
            leadership: kept("leadership", leadership),
          },
        });
      }
    }
  }

  const edits: FieldEdit[] = [];
  if (built && own && valid && upToDate) {
    const put = (field: string, value: number) => {
      if (own[field] !== undefined && own[field] !== value) {
        edits.push({ field, value });
      }
    };
    // The potential first: the game has no player above his.
    put("potential_ability", Math.max(potential, ability));
    put("current_ability", ability);
    for (const [key, value] of Object.entries(built.attributes)) {
      put(`attribute.${key}`, value);
    }
    for (const [key, value] of Object.entries(built.positions)) {
      put(`position.${key}`, value);
    }
    if (wanted) {
      for (const key of PERSONALITY_KEYS) {
        put(`personality.${key}`, wanted[key]);
      }
    }
    const born = dateFromNumber(own.date_of_birth ?? 0);
    if (age !== null && age !== start.age && born && gameDate) {
      const before = gameDate.month < born.month || (gameDate.month === born.month && gameDate.day < born.day);
      put("date_of_birth", numberFromDate(plusYears(born, gameDate.year - age - (before ? 1 : 0) - born.year)));
    }
  }

  const rows = (keys: readonly (typeof MENTAL)[number][]): RatingRow[] =>
    keys.flatMap((key) => {
      const stored = built?.attributes[key];
      if (stored === undefined) {
        return [];
      }
      const value = shown(key, stored);
      const now = own?.[`attribute.${key}`];
      const old = now === undefined ? value : shown(key, now);
      const lowerIsBetter = LOWER_IS_BETTER.has(key);
      const up = value > old;
      return [
        {
          key,
          label: ATTRIBUTE_LABELS[key],
          value,
          lowerIsBetter,
          trend: value === old ? undefined : { up, good: up !== lowerIsBetter, title: text.was(old) },
        },
      ];
    });

  const locked = write.report !== null || write.busy !== null;
  const goalkeeper = answer?.position === "gk";

  return (
    <ShapeDialog
      className="build-dialog"
      title={text.buildTitle}
      name={player.name}
      note={text.buildIntro}
      write={write}
      action={{ label: massEditText.apply, busyLabel: massEditText.applying, edits }}
      onClose={onClose}
    >
      <fieldset className="mass-fields shape-fields" disabled={locked}>
        <div className="build-form">
          <label>
            <span>{playerListText.filters.age}</span>
            <input
              type="number"
              name="age"
              min={14}
              max={50}
              value={ageText}
              aria-invalid={!ageFits || undefined}
              onChange={(e) => setAge(e.currentTarget.value)}
            />
          </label>
          <label>
            <span>{playerListText.filters.position}</span>
            <select name="position" value={position} onChange={(e) => setPosition(e.currentTarget.value)}>
              {POSITIONS.map((key) => (
                <option key={key} value={key}>
                  {positionLabel(key)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{scoutingText.columns.role}</span>
            <select name="role" value={chosenRole ? role : ""} onChange={(e) => setRole(e.currentTarget.value)}>
              <option value="">{text.anyRole}</option>
              {PHASES.map((phase) => (
                <optgroup
                  key={phase}
                  label={phase === "inPossession" ? scoutingText.brief.inPossession : scoutingText.brief.outOfPossession}
                >
                  {roles
                    .filter((r) => r.phase === phase)
                    .map((r) => (
                      <option key={r.key} value={`${r.phase}:${r.key}`}>
                        {roleName(r.key)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label>
            <span>{text.kind}</span>
            <select name="type" value={type} onChange={(e) => setType(e.currentTarget.value as PlayerType)}>
              {PLAYER_TYPES.map((key) => (
                <option key={key} value={key}>
                  {text.types[key]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{profileText.currentAbility}</span>
            <input
              type="number"
              name="ability"
              min={1}
              max={200}
              value={abilityText}
              aria-invalid={ability === null || undefined}
              onChange={(e) => setAbility(e.currentTarget.value)}
            />
          </label>
          <label>
            <span>{profileText.potentialAbility}</span>
            <input
              type="number"
              name="potential"
              min={ability ?? 1}
              max={200}
              value={potentialText}
              aria-invalid={potential === null || undefined}
              onChange={(e) => setPotential(e.currentTarget.value)}
              // Never below the current ability, once it is typed.
              onBlur={() => {
                if (potential !== null && ability !== null && potential < ability) {
                  setPotential(String(ability));
                }
              }}
            />
          </label>
          <label>
            <span>{playerListText.filters.strongFoot}</span>
            <select name="foot" value={foot} onChange={(e) => setFoot(e.currentTarget.value as typeof foot)}>
              {FEET_CHOICES.map((key) => (
                <option key={key} value={key}>
                  {key === "left"
                    ? playerListText.filters.footLeft
                    : key === "right"
                      ? playerListText.filters.footRight
                      : text.both}
                </option>
              ))}
            </select>
          </label>
          {foot !== "both" && (
            <label>
              <span>{text.weakFoot}</span>
              <input
                type="number"
                name="weak"
                min={1}
                max={20}
                value={weakText}
                aria-invalid={weak === null || undefined}
                onChange={(e) => setWeak(e.currentTarget.value)}
              />
            </label>
          )}
          <label>
            <span>{profileText.personality}</span>
            <select
              name="personality"
              value={chosenType}
              onChange={(e) => setPersonality(e.currentTarget.value as PersonalityType | "")}
            >
              <option value="">{text.keep}</option>
              {types.map((key) => (
                <option key={key} value={key}>
                  {PERSONALITY_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <Chosen
          name="strengths"
          title={text.strengths}
          chosen={stands}
          options={telling.filter((key) => !stands.includes(key) && !lacks.includes(key))}
          onChange={setStrengths}
        />
        <Chosen
          name="weaknesses"
          title={text.weaknesses}
          chosen={lacks}
          options={telling.filter((key) => !stands.includes(key) && !lacks.includes(key))}
          onChange={setWeaknesses}
        />
      </fieldset>

      {answer !== null && shape === null ? (
        <p className="muted" role="status">
          {text.none}
        </p>
      ) : built === null ? (
        write.error === null && (
          <p className="muted" role="status">
            {recipeText.working}
          </p>
        )
      ) : (
        <>
          <div className="build-fits">
            <p role="status">
              {text.fits(Math.round(built.fitted), profileText.currentAbilityShort, formatNumber(shape?.players ?? 0))}
            </p>
            <button type="button" className="build-again" disabled={locked} onClick={() => setSeed(seed + 1)}>
              {text.another}
            </button>
          </div>
          <div className="build-result">
            <RatingGroup
              title={goalkeeper ? profileText.goalkeeping : profileText.technical}
              rows={rows(goalkeeper ? GOALKEEPING : TECHNICAL)}
            />
            <RatingGroup title={profileText.mental} rows={rows(MENTAL)} />
            <RatingGroup title={profileText.physical} rows={rows(PHYSICAL)} />
          </div>
        </>
      )}
    </ShapeDialog>
  );
}

/** The strengths or the weaknesses: the ones chosen as chips, and a select that adds one. */
function Chosen({
  name,
  title,
  chosen,
  options,
  onChange,
}: {
  name: string;
  title: string;
  chosen: string[];
  options: string[];
  onChange: (next: string[]) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Where focus goes after a change that takes away the control that had it: this chip's button, or the select.
  const focusAt = useRef<number | null>(null);
  const label = (key: string) => (ATTRIBUTE_LABELS as Record<string, string>)[key] ?? key;
  const full = chosen.length >= MOST_CHOSEN;

  useEffect(() => {
    const at = focusAt.current;
    if (at === null) {
      return;
    }
    focusAt.current = null;
    const buttons = box.current?.querySelectorAll<HTMLElement>("button");
    (buttons?.[Math.min(at, buttons.length - 1)] ?? box.current?.querySelector("select"))?.focus();
  }, [chosen.length]);

  return (
    <div ref={box} className={`build-chosen ${name}`} role="group" aria-label={title}>
      <span className="build-chosen-title">{title}</span>
      {chosen.length > 0 && (
        <ul className="compare-chips">
          {chosen.map((key, at) => (
            <li key={key} className="compare-chip">
              <span className="compare-chip-name">{label(key)}</span>
              <button
                type="button"
                className="icon-button"
                aria-label={text.remove(label(key))}
                onClick={() => {
                  focusAt.current = at;
                  onChange(chosen.filter((other) => other !== key));
                }}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m5 5 10 10M15 5 5 15" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <select
        aria-label={title}
        value=""
        disabled={full}
        // An arrow on a closed select picks at once, and adds: it opens the list instead.
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !e.altKey) {
            e.preventDefault();
            e.currentTarget.showPicker?.();
          }
        }}
        onChange={(e) => {
          // With the last place taken the select is disabled: focus moves to the last chip.
          if (chosen.length === MOST_CHOSEN - 1) {
            focusAt.current = MOST_CHOSEN - 1;
          }
          onChange([...chosen, e.currentTarget.value]);
        }}
      >
        <option value="" disabled>
          {text.add}
        </option>
        {options.map((key) => (
          <option key={key} value={key}>
            {label(key)}
          </option>
        ))}
      </select>
    </div>
  );
}
