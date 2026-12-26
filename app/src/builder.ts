// The player builder: a set of attributes for a wanted position, role, ability and kind of player, shaped as the game
// shapes its own. It starts from what players of the position with about that ability and age look like (see
// `typical_attributes` in the app's Rust), leans that towards the role, the kind of player and the strengths and
// weaknesses asked for, and then moves everything together until the attributes fit the ability (see `abilityFit`).
//
// No imports but the ability sum, so that a check can run this very code in Node.

import { abilityFit, MODEL, WEAK_FOOT, type AbilityModel } from "./abilityFit.ts";

/** What the game's own players of a position and an ability look like, on the scale the game shows (1–20). */
export interface TypicalPlayer {
  players: number;
  attributes: Readonly<Record<string, { readonly mean: number; readonly spread: number }>>;
  positions: Readonly<Record<string, number>>;
  heightCm: number;
}

/** The kinds of player there are to ask for. */
export const PLAYER_TYPES = ["balanced", "technical", "physical", "intelligent", "quick", "tireless"] as const;
export type PlayerType = (typeof PLAYER_TYPES)[number];

/** How far each kind leans, in spreads: what tells one player of a position from another. */
const LEANINGS: Readonly<Record<PlayerType, Readonly<Record<string, number>>>> = {
  balanced: {},
  technical: {
    first_touch: 1.1, technique: 1.2, passing: 1, dribbling: 0.9, crossing: 0.5, finishing: 0.4, long_shots: 0.4,
    free_kicks: 0.6, corners: 0.5, flair: 0.8, vision: 0.6, composure: 0.3, agility: 0.3, balance: 0.3,
    strength: -1, jumping_reach: -0.8, stamina: -0.4, aggression: -0.6, heading: -0.6, bravery: -0.4,
    handling: 0.6, kicking: 0.9, throwing: 0.6,
  },
  physical: {
    strength: 1.3, jumping_reach: 1.1, stamina: 0.9, pace: 0.6, acceleration: 0.4, natural_fitness: 0.7, bravery: 0.7,
    aggression: 0.7, heading: 0.6, balance: 0.4, technique: -0.9, first_touch: -0.7, passing: -0.7, vision: -0.8,
    flair: -0.6, dribbling: -0.4, aerial_reach: 1, agility: 0.2,
  },
  intelligent: {
    decisions: 1.2, anticipation: 1.1, vision: 0.9, composure: 0.9, concentration: 0.9, positioning: 0.8,
    off_the_ball: 0.8, teamwork: 0.5, leadership: 0.4, pace: -0.9, acceleration: -0.9, agility: -0.4, flair: -0.3,
    command_of_area: 0.8, communication: 0.8,
  },
  quick: {
    pace: 1.4, acceleration: 1.4, agility: 0.9, balance: 0.4, dribbling: 0.5, off_the_ball: 0.3, strength: -0.9,
    jumping_reach: -0.8, heading: -0.6, positioning: -0.5, decisions: -0.4, passing: -0.3, reflexes: 0.7,
    rushing_out: 0.7,
  },
  tireless: {
    work_rate: 1.4, stamina: 1.3, teamwork: 1, determination: 0.8, natural_fitness: 0.9, bravery: 0.7, aggression: 0.6,
    tackling: 0.4, flair: -0.9, technique: -0.6, finishing: -0.4, vision: -0.5, long_shots: -0.3, concentration: 0.4,
  },
};

/** How far a role's key attributes and the ones that help lean, in spreads. */
const ROLE_KEY = 0.8;
const ROLE_OTHER = 0.35;

/** How far a strength is above what is typical, and a weakness below, in spreads, and at least in points. */
const STANDS_OUT = 1.9;
const STANDS_OUT_POINTS = 2.5;

/** How much of chance there is in each attribute, in spreads: no two players of a kind are the same. */
const CHANCE = 0.35;

/** The attributes left as they are: nothing the user asks for says what they should be. */
const LEFT_ALONE = ["consistency", "dirtiness", "important_matches", "injury_proneness", "versatility"];

export interface BuildRequest {
  /** The key of the position he is built for: "mc". */
  position: string;
  ability: number;
  /** The attributes of the role he is built for, by their keys; empty for no role in particular. */
  roleKey: readonly string[];
  roleOther: readonly string[];
  type: PlayerType;
  strengths: readonly string[];
  weaknesses: readonly string[];
  strongFoot: "left" | "right" | "both";
  /** What the weaker foot is rated, 1–20; the stronger one is 20. */
  weakFoot: number;
  /** Which of the many players like this: another number gives another one. */
  seed: number;
  /** Attributes (as stored) that stay as given, such as those a personality decides: the others fit around them. */
  fixed?: Readonly<Record<string, number>>;
}

export interface BuiltPlayer {
  /** By key without a group ("tackling", "left_foot"), as stored: 5–100. */
  attributes: Record<string, number>;
  /** Every position's rating, 1–20. */
  positions: Record<string, number>;
  /** The ability the attributes fit, which is the one asked for unless it is out of their reach. */
  fitted: number;
}

/** Numbers between 0 and 1 that come out the same for the same seed (mulberry32). */
function chances(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

/** The positions of the player: at home in the one asked for, the others as players like him are rated. */
function positionsFor(typical: TypicalPlayer, position: string): Record<string, number> {
  const ratings: Record<string, number> = {};
  for (const [key, mean] of Object.entries(typical.positions)) {
    // Another position a player like this is at home in is for a versatile one: a little less than there.
    ratings[key] = clamp(Math.round(Math.min(mean, 14)), 1, 20);
  }
  if (position !== "gk") {
    ratings.gk = 1;
  }
  ratings[position] = 20;
  return ratings;
}

/** A player for `request`, from what is typical: his attributes, his positions and the ability they fit. */
export function buildPlayer(typical: TypicalPlayer, request: BuildRequest, model: AbilityModel = MODEL): BuiltPlayer {
  const chance = chances(request.seed);
  const leaning = LEANINGS[request.type];
  const goalkeeper = request.position === "gk";
  const shape: { key: string; base: number; moves: boolean; least: number; most: number }[] = [];
  for (const [key, { mean, spread }] of Object.entries(typical.attributes)) {
    if (LEFT_ALONE.includes(key) || key === "left_foot" || key === "right_foot") {
      continue;
    }
    // Two draws make a chance that is more often small than large.
    const luck = (chance() + chance() - 1) * 2 * CHANCE;
    // Where everyone is much the same (a striker's handling), nothing leans.
    let lean = (leaning[key] ?? 0) + luck;
    if (request.roleKey.includes(key)) {
      lean += ROLE_KEY;
    } else if (request.roleOther.includes(key)) {
      lean += ROLE_OTHER;
    }
    let base = mean + lean * spread;
    let [least, most] = [1, 20];
    if (request.strengths.includes(key)) {
      base = Math.max(base, mean + Math.max(STANDS_OUT * spread, STANDS_OUT_POINTS));
      least = Math.min(20, Math.round(mean));
    } else if (request.weaknesses.includes(key)) {
      base = Math.min(base, mean - Math.max(STANDS_OUT * spread, STANDS_OUT_POINTS));
      most = Math.max(1, Math.round(mean));
    }
    // An outfield player's goalkeeping stays what it is, whatever his ability.
    const keeping = isGoalkeeping(key);
    shape.push({ key, base, moves: keeping === goalkeeper || !keeping, least, most });
  }
  const weak = Math.round(clamp(request.weakFoot, 1, 20)) * 5;
  const feet = {
    left_foot: request.strongFoot === "right" ? weak : 100,
    right_foot: request.strongFoot === "left" ? weak : 100,
  };
  const positions = positionsFor(typical, request.position);
  /** Everyone moved by `shift` points, as stored. */
  const moved = (shift: number): Record<string, number> => {
    const attributes: Record<string, number> = { ...feet };
    for (const { key, base, moves, least, most } of shape) {
      attributes[key] = Math.round(clamp(base + (moves ? shift : 0), least, most) * 5);
    }
    return Object.assign(attributes, request.fixed);
  };
  const fits = (shift: number) => abilityFit(moved(shift), positions, model) ?? 0;
  // The higher the shift, the higher the ability: halving finds the one that fits, a hair under rather than over, as
  // the game takes attributes worth more than the ability back down.
  let [low, high] = [-19, 19];
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (fits(middle) <= request.ability) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return { attributes: moved(low), positions, fitted: fits(low) };
}

/** The attributes only a goalkeeper's training raises. */
const KEEPING = new Set([
  "aerial_reach", "command_of_area", "communication", "eccentricity", "handling", "kicking", "one_on_ones", "punching",
  "reflexes", "rushing_out", "throwing",
]);
const isGoalkeeping = (key: string) => KEEPING.has(key);

/** The attributes that can be asked for as strengths or weaknesses: those a player of the position is told by. */
export function tellingAttributes(typical: TypicalPlayer, position: string): string[] {
  const goalkeeper = position === "gk";
  return Object.keys(typical.attributes).filter(
    (key) => !LEFT_ALONE.includes(key) && !key.endsWith("_foot") && (goalkeeper || !isGoalkeeping(key)),
  );
}

export { WEAK_FOOT };
