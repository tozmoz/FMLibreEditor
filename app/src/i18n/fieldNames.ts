// The names a dictionary gives the editable fields, for the sentences of its `errors`. The panels name fields through
// `fieldLabel` in labels.ts; a failure does not say whose field it was, so players' attributes are tried before
// those of staff.

import type { Strings } from "./en";

/** The contract code of each job the game keeps someone's interest in, for its name. */
export const INTEREST_JOBS: Readonly<Record<string, number>> = {
  manager: 16,
  assistant: 20,
  coach: 2,
  physio: 12,
  scout: 14,
  goalkeeping_coach: 34,
  fitness_coach: 26,
  set_piece_coach: 22,
  chairperson: 4,
  director_of_football: 10,
  youth_development: 64,
  loan_manager: 86,
  analyst: 60,
  sports_scientist: 48,
  technical_director: 88,
};

/** The text of `table` for `key`; nothing for a key the table lacks, however it is spelled (e.g. "constructor"). */
function own(table: object, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(table, key) ? (table as Record<string, string>)[key] : undefined;
}

/** The name `dict` gives the field `key` ("contract.wage", "attribute.finishing", …); an unknown key as it is. */
export function fieldName(dict: Strings, key: string): string {
  const fixed = own(dict.fields, key);
  if (fixed !== undefined) {
    return fixed;
  }
  const [group, name = ""] = key.split(".");
  switch (group) {
    case "attribute":
      return own(dict.attributes, name) ?? own(dict.staffAttributes, name) ?? key;
    case "personality":
      return own(dict.personality, name) ?? key;
    case "trait":
      return dict.profile.traitName(Number(name));
    case "job_interest":
      return dict.people.jobField(own(dict.jobs, String(INTEREST_JOBS[name])) ?? name);
    case "style":
      return dict.staffStyle.ratingField(own(dict.staffStyle.ratings, name) ?? name);
    case "formation": {
      const out = name.endsWith("_out");
      const place = own(dict.staffStyle.formationPlaces, out ? name.slice(0, -"_out".length) : name);
      return place === undefined ? key : dict.staffStyle.formationField(place, out);
    }
    case "set_piece":
      return dict.staffStyle.setPieceField(own(dict.staffStyle.setPieceNames, name) ?? name);
    case "manager":
      return dict.staffStyle.traitField(own(dict.staffStyle.traitNames, name) ?? name);
    case "supporters":
      return dict.clubProfile.supporterField(dict.clubProfile.supporters, own(dict.supporterTraits, name) ?? name);
    case "supporter_mix":
      return dict.clubProfile.supporterField(dict.clubProfile.supporterMix, own(dict.supporterMix, name) ?? name);
    case "team": {
      // A national team's other teams: `team.10.reputation` is the reputation of its under-21s.
      const kind = Number(name);
      return Number.isInteger(kind) && key.endsWith(".reputation")
        ? dict.national.teamReputation(dict.national.teamKinds[kind] ?? dict.national.teamType(kind))
        : key;
    }
    case "position": {
      const position = own(dict.positions, name);
      return position === undefined ? key : dict.edit.positionRating(position);
    }
    case "prize": {
      // A final position's amount: `prize.place.3`; the amounts per match are in `fields`.
      const place = Number(key.split(".")[2]);
      return name === "place" && Number.isInteger(place) ? dict.leaguePrizes.placeField(place) : key;
    }
    default:
      return key;
  }
}
