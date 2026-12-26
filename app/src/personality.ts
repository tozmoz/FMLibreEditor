// The personality the game gives a player ("Model Citizen", "Determined"...), worked out from his values the way the
// game does: a fixed list of rules, the first that holds names it, Balanced when none does. The list was found by
// RootTourist on Steam build 26797085 (FM 27.1.1) and checked against 518 players and in-game edits (issue #273); his
// in-game cases are tools/personality/cases.csv, which tools/personality/check.mjs runs this against.
//
// This file imports nothing, so that the check can load it on its own.

/** The personality types, in the order the game tries them. */
export const PERSONALITY_TYPES = [
  "modelCitizen",
  "perfectionist",
  "temperamental",
  "bornLeader",
  "charismaticLeader",
  "leader",
  "modelProfessional",
  "professional",
  "slack",
  "casual",
  "driven",
  "mercenary",
  "fickle",
  "veryAmbitious",
  "ambitious",
  "determined",
  "unambitious",
  "unsporting",
  "realist",
  "honest",
  "sporting",
  "easilyDiscouraged",
  "lowDetermination",
  "devoted",
  "veryLoyal",
  "loyal",
  "spineless",
  "lowSelfBelief",
  "ironWilled",
  "resilient",
  "lightHearted",
  "spirited",
  "resolute",
  "jovial",
  "fairlyDetermined",
  "fairlyProfessional",
  "fairlyAmbitious",
  "fairlyLoyal",
  "fairlySporting",
  "balanced",
] as const;

export type PersonalityType = (typeof PERSONALITY_TYPES)[number];

/** The values the type is worked out from, 1–20 as the game shows them. */
export interface PersonalityValues {
  determination: number;
  leadership: number;
  ambition: number;
  loyalty: number;
  pressure: number;
  professionalism: number;
  sportsmanship: number;
  temperament: number;
}

export interface PersonalityPlayer {
  age: number;
  /** Whether the game made him (a newgen): only newgens are given the negative types. */
  newgen: boolean;
  /** Whether he plays for a club among his favourites at level 100: the editor does not read it yet. */
  devotedClub?: boolean;
}

/** The first players the game makes have UIDs from here: the guess where the newgen flag cannot be read. */
export const FIRST_NEWGEN_UID = 2_002_000_000;

/** The least and the most a value may be for a rule to hold. */
type Bounds = readonly [least: number, most: number];

interface PersonalityRule {
  type: PersonalityType;
  /** The values the rule looks at; the others may be anything. */
  needs: Partial<Record<keyof PersonalityValues, Bounds>>;
  /** For players of 23 or older. */
  adult?: true;
  /** For players the game made. */
  newgen?: true;
  /** For one who plays for a club among his favourites. */
  devoted?: true;
}

const from = (least: number): Bounds => [least, 20];
const upTo = (most: number): Bounds => [1, most];

/** The rules in the order the game tries them: the first that holds names the type. */
const RULES: readonly PersonalityRule[] = [
  {
    type: "modelCitizen",
    needs: {
      determination: from(15), loyalty: from(15), pressure: from(15), professionalism: from(15),
      sportsmanship: from(15), temperament: from(15), ambition: from(12),
    },
  },
  {
    type: "perfectionist",
    needs: { determination: from(14), ambition: from(14), professionalism: from(14), temperament: upTo(9) },
  },
  { type: "temperamental", needs: { professionalism: upTo(10), temperament: upTo(4) }, newgen: true },
  { type: "bornLeader", needs: { leadership: from(19), determination: from(20) }, adult: true },
  {
    type: "charismaticLeader",
    needs: { leadership: from(19), sportsmanship: from(18), temperament: from(18) },
    adult: true,
  },
  { type: "leader", needs: { leadership: from(19) }, adult: true },
  { type: "modelProfessional", needs: { professionalism: from(20) }, adult: true },
  { type: "professional", needs: { professionalism: from(18) } },
  { type: "slack", needs: { determination: upTo(9), professionalism: upTo(1) }, newgen: true },
  { type: "casual", needs: { determination: upTo(9), professionalism: upTo(4) }, newgen: true },
  { type: "driven", needs: { determination: from(18), ambition: from(12) } },
  { type: "mercenary", needs: { ambition: from(16), loyalty: upTo(3) }, newgen: true },
  { type: "fickle", needs: { ambition: from(16), loyalty: upTo(6) }, newgen: true },
  { type: "veryAmbitious", needs: { ambition: from(20), loyalty: upTo(9) } },
  { type: "ambitious", needs: { ambition: from(16), loyalty: upTo(9) } },
  { type: "determined", needs: { determination: from(18) } },
  { type: "unambitious", needs: { ambition: upTo(5), loyalty: from(11) }, newgen: true },
  { type: "unsporting", needs: { sportsmanship: upTo(1), determination: from(11) }, newgen: true },
  { type: "realist", needs: { sportsmanship: upTo(4), determination: from(11) }, newgen: true },
  { type: "honest", needs: { sportsmanship: from(20), determination: upTo(9) } },
  { type: "sporting", needs: { sportsmanship: from(18), determination: upTo(9) } },
  { type: "easilyDiscouraged", needs: { determination: upTo(1), ambition: upTo(9) }, newgen: true },
  { type: "lowDetermination", needs: { determination: upTo(5), ambition: upTo(9) }, newgen: true },
  // The loyal types have no lower bound on ambition: a newgen with little is Unambitious first.
  { type: "devoted", needs: { loyalty: from(20), ambition: upTo(7) }, devoted: true },
  { type: "veryLoyal", needs: { loyalty: from(20), ambition: upTo(7) } },
  { type: "loyal", needs: { loyalty: from(18), ambition: upTo(7) } },
  { type: "spineless", needs: { determination: upTo(9), pressure: upTo(1) }, newgen: true },
  { type: "lowSelfBelief", needs: { determination: upTo(9), pressure: upTo(3) }, newgen: true },
  { type: "ironWilled", needs: { determination: from(15), pressure: from(20) } },
  { type: "resilient", needs: { determination: from(15), pressure: from(17) } },
  { type: "lightHearted", needs: { pressure: from(15), sportsmanship: from(15), temperament: from(10) } },
  { type: "spirited", needs: { pressure: from(15), professionalism: from(11), temperament: from(10) } },
  { type: "resolute", needs: { determination: from(15), professionalism: from(15) } },
  { type: "jovial", needs: { pressure: from(15), professionalism: upTo(10), temperament: from(10) } },
  { type: "fairlyDetermined", needs: { determination: from(15) } },
  { type: "fairlyProfessional", needs: { professionalism: from(15) } },
  { type: "fairlyAmbitious", needs: { ambition: from(15) } },
  { type: "fairlyLoyal", needs: { loyalty: from(15) } },
  { type: "fairlySporting", needs: { sportsmanship: from(15) } },
];

/** Whether the rule is one the game tries for this player, whatever his values. */
const isFor = (rule: PersonalityRule, player: PersonalityPlayer): boolean =>
  (!rule.adult || player.age >= 23) &&
  (!rule.newgen || player.newgen) &&
  (!rule.devoted || player.devotedClub === true);

const boundsOf = (rule: PersonalityRule) =>
  Object.entries(rule.needs) as [keyof PersonalityValues, Bounds][];

const holds = (rule: PersonalityRule, values: PersonalityValues): boolean =>
  boundsOf(rule).every(([key, [least, most]]) => values[key] >= least && values[key] <= most);

/** The personality type the game gives a player with `values`. */
export function personalityType(values: PersonalityValues, player: PersonalityPlayer): PersonalityType {
  return RULES.find((rule) => isFor(rule, player) && holds(rule, values))?.type ?? "balanced";
}

/** The types this player can be given: some are only for players of 23 or older, or for those the game made. */
export function typesFor(player: PersonalityPlayer): PersonalityType[] {
  return PERSONALITY_TYPES.filter((type) => {
    const rule = RULES.find((other) => other.type === type);
    return rule === undefined || isFor(rule, player);
  });
}

/** How many rules that come first are put out of the way before giving up. */
const MOST_STEPS = 60;

/**
 * The values closest to `values` that make the game call this player `type`: each value the type's own rule looks at
 * moved into its bounds, then, for every rule the game tries first that would still hold, the value moved out of it
 * that has the least way to go. Null for a type this player cannot have.
 */
export function valuesFor(
  type: PersonalityType,
  values: PersonalityValues,
  player: PersonalityPlayer,
): PersonalityValues | null {
  const wanted = RULES.find((rule) => rule.type === type);
  if (wanted !== undefined && !isFor(wanted, player)) {
    return null;
  }
  const next = { ...values };
  // How far each value may go: the type's own bounds first, narrowed by every rule put out of the way.
  const room = {} as Record<keyof PersonalityValues, [number, number]>;
  for (const key of Object.keys(next) as (keyof PersonalityValues)[]) {
    const [least, most] = wanted?.needs[key] ?? [1, 20];
    room[key] = [least, most];
    next[key] = Math.min(most, Math.max(least, next[key]));
  }
  for (let step = 0; step < MOST_STEPS; step++) {
    const first = RULES.find((rule) => isFor(rule, player) && holds(rule, next));
    if ((first?.type ?? "balanced") === type) {
      return next;
    }
    if (first === undefined) {
      return null;
    }
    // Out of the first rule's bounds, where the room lets a value go: the shortest way.
    let best: { key: keyof PersonalityValues; to: number; way: number } | null = null;
    for (const [key, [least, most]] of boundsOf(first)) {
      for (const to of [least - 1, most + 1]) {
        const [low, high] = room[key];
        const way = Math.abs(to - next[key]);
        if (to >= Math.max(1, low) && to <= Math.min(20, high) && (best === null || way < best.way)) {
          best = { key, to, way };
        }
      }
    }
    if (best === null) {
      return null;
    }
    // It stays out of that rule from here on.
    if (best.to < next[best.key]) {
      room[best.key][1] = best.to;
    } else {
      room[best.key][0] = best.to;
    }
    next[best.key] = best.to;
  }
  return null;
}
