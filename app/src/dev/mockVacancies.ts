// The browser preview's managers for clubs without one (see appointments.rs of the core): who is proposed for each club,
// matched as the core matches them, for `plan_managers`.

import type { ClubSummary, ManagerRow, ManagersPlan, ManagersRequest, StaffSummary } from "../types";

interface VacancyFixtures {
  staff: readonly StaffSummary[];
  woman: (uid: number) => boolean;
  reputation: (member: StaffSummary) => number;
  /** How well someone knows the football of a nation, up to 100. */
  knowledge: (member: StaffSummary, nation: number | null) => number;
}

/** From this age the fixture staff are about to retire. */
const RETIRING_AGE = 68;

/** `plan_managers`: the nearest in reputation for each of `clubs`, which have no manager, the best match of all first. */
export function planManagers(
  clubs: readonly ClubSummary[],
  request: ManagersRequest,
  { staff, woman, reputation, knowledge }: VacancyFixtures,
): ManagersPlan {
  const { minReputation = 0, maxReputation = 10_000, keep, without } = request;
  const free = staff.filter(
    (one) =>
      one.clubUid === null &&
      (one.age ?? 0) < RETIRING_AGE &&
      reputation(one) >= minReputation &&
      reputation(one) <= maxReputation,
  );
  const pairs = clubs
    .flatMap((club) =>
      free
        .filter((one) => woman(one.uid) === club.women)
        .filter((one) => !without.some((pair) => pair.club === club.uid && pair.manager === one.uid))
        .map((member) => {
          const sameNation = member.nationUid !== null && member.nationUid === club.nationUid;
          const knows = sameNation ? 0 : knowledge(member, club.nationUid);
          const kept = keep.some((pair) => pair.club === club.uid && pair.manager === member.uid);
          const apart = Math.abs(reputation(member) - (club.reputation ?? 0)) - (sameNation ? 1000 : 5 * knows);
          return { club, member, sameNation, knows, apart: kept ? -Infinity : apart };
        }),
    )
    .sort((a, b) => (a.apart === b.apart ? 0 : a.apart - b.apart));
  const managers = new Map<number, ManagerRow["manager"]>();
  const taken = new Set<number>();
  for (const { club, member, sameNation, knows } of pairs) {
    if (!managers.has(club.uid) && !taken.has(member.uid)) {
      taken.add(member.uid);
      const { uid, name, age, nation, nationUid } = member;
      const known = reputation(member);
      managers.set(club.uid, {
        uid,
        name,
        age,
        nation,
        nationUid,
        reputation: known,
        sameNation,
        knows,
        wage: 500 * Math.max(1, Math.round(known / 400)),
      });
    }
  }
  return { total: clubs.length, rows: clubs.map((club) => ({ club, manager: managers.get(club.uid) ?? null })) };
}
