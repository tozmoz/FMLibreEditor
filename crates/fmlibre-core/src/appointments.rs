//! A manager for each of several clubs without one, from the staff who have no club.
//!
//! Who goes where is the editor's own choice, not the game's. Those who would like to manage are looked at, but for
//! those the game plans to retire. Each club is worth more to someone the nearer his reputation is to the club's, both
//! from 0 to 10,000 as the game keeps them; someone from the club's nation counts as a good deal nearer, and someone who
//! knows the football of that nation as somewhat nearer, the better he knows it. The best match of all is made first,
//! then the best of those left, and so on, so that nobody goes to two clubs. The languages people speak are not looked
//! at, as the editor does not read which one is spoken in a nation.
//!
//! It works on the staff as the lists have them, and reads from the game their reputations, what they know and the
//! contract each would get (see `Session::plan_staff_signing`). Nothing is written.

use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap, HashSet};

use serde::{Deserialize, Serialize};

use crate::backroom::asking_wage;
use crate::clubs::ClubSummary;
use crate::knowledge::NationKnowledge;
use crate::session::Session;
use crate::staff::StaffSummary;
use crate::staff_move::MANAGER;
use crate::transfer::{MoveError, MoveTerms};

/// How much nearer in reputation someone from the club's nation counts as, and someone who knows its football, for each
/// of the up to 100 points he knows it.
const SAME_NATION: i32 = 1000;
const KNOWN: i32 = 5;
const MOST_KNOWN: i32 = 100;

/// How much further off someone counts as who has not said which jobs he would like.
const NOT_SAID: i32 = 1500;

/// From this age someone is taken to be about to retire, where the editor cannot read whom the game plans to retire.
const RETIRING_AGE: u16 = 68;

/// A manager at a club, by their UIDs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub struct Appointment {
    pub club: u32,
    pub manager: u32,
}

/// Which managers to propose.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ManagersRequest {
    /// Bounds on the managers' reputation, 0 to 10,000.
    pub min_reputation: Option<u16>,
    pub max_reputation: Option<u16>,
    /// Those proposed already that stay where they are.
    pub keep: Vec<Appointment>,
    /// Those not to be proposed for that club.
    pub without: Vec<Appointment>,
}

/// Someone proposed as a club's manager.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProposedManager {
    pub uid: u32,
    pub name: String,
    pub age: Option<u16>,
    pub nation: Option<String>,
    pub nation_uid: Option<u32>,
    /// 0 to 10,000.
    pub reputation: u16,
    /// Whether he is from the club's nation, and if not, how well he knows its football, up to 100.
    pub same_nation: bool,
    pub knows: u8,
    /// What he would be paid a week, pounds.
    pub wage: i64,
}

/// A club without a manager, who is proposed for it, if anyone is left, and why he could not sign there.
#[derive(Debug)]
pub struct ProposedPlace {
    pub club: ClubSummary,
    pub manager: Option<ProposedManager>,
    pub refused: Option<MoveError>,
}

/// Someone who could take over at a club.
struct Candidate<'a> {
    member: &'a StaffSummary,
    reputation: u16,
    /// Whether he has said that he would like to manage.
    keen: bool,
}

impl Session {
    /// A manager for each of `clubs`, which have none, as `request` asks for them, of `staff`, all there are (see the
    /// module's notes), in the clubs' order. Only reads memory.
    pub fn propose_managers<'a>(
        &self,
        clubs: &[&ClubSummary],
        staff: impl IntoIterator<Item = &'a StaffSummary>,
        request: &ManagersRequest,
    ) -> Vec<ProposedPlace> {
        let asked: HashSet<u32> = clubs.iter().map(|club| club.uid).collect();
        let mut own: HashMap<u32, Vec<&StaffSummary>> = HashMap::new();
        let mut free: Vec<(&StaffSummary, bool)> = Vec::new();
        for member in staff {
            match member.club_uid {
                Some(club) if asked.contains(&club) => own.entry(club).or_default().push(member),
                Some(_) => {}
                None => free.extend(would_manage(member).map(|keen| (member, keen))),
            }
        }
        let members: Vec<&StaffSummary> = free.iter().map(|&(member, _)| member).collect();
        let retiring: HashSet<u32> = match self.planned_to_retire(&members) {
            Some(planned) => planned.into_iter().collect(),
            None => members.iter().filter(|m| m.age.is_none_or(|age| age >= RETIRING_AGE)).map(|m| m.uid).collect(),
        };
        let reputation = |member: &StaffSummary| {
            let bytes = self.process.read_bytes(member.address + self.layout.staff.current_reputation, 2).ok()?;
            Some(u16::from_le_bytes([bytes[0], bytes[1]]))
        };
        let mut candidates: Vec<Candidate> = free
            .into_iter()
            .filter(|(member, _)| !retiring.contains(&member.uid))
            .filter_map(|(member, keen)| Some(Candidate { member, reputation: reputation(member)?, keen }))
            .filter(|c| request.min_reputation.is_none_or(|min| c.reputation >= min))
            .filter(|c| request.max_reputation.is_none_or(|max| c.reputation <= max))
            .collect();
        // Of two who suit a club as well, the better one.
        candidates.sort_by_key(|c| (Reverse(c.member.current_ability), c.member.uid));

        let mut known: HashMap<u32, Vec<NationKnowledge>> = HashMap::new();
        let mut knows = |member: &StaffSummary, club: &ClubSummary| {
            let nations = known.entry(member.uid).or_insert_with(|| self.nation_knowledge(member).unwrap_or_default());
            let nation = nations.iter().find(|n| Some(n.uid) == club.nation_uid && n.women == club.women);
            nation.map_or(0, |nation| nation.level)
        };
        let matched = match_managers(clubs, &candidates, request, &mut knows);
        let mut places = Vec::with_capacity(clubs.len());
        for (&club, matched) in clubs.iter().zip(matched) {
            let Some(Candidate { member, reputation, .. }) = matched.map(|at| &candidates[at]) else {
                places.push(ProposedPlace { club: club.clone(), manager: None, refused: None });
                continue;
            };
            let asked = asking_wage(member, MANAGER, own.get(&club.uid).map_or(&[], Vec::as_slice));
            let planned = self.plan_staff_signing(member, club, MANAGER, MoveTerms { wage: asked, expires: None });
            let (made, refused) = match planned {
                Ok(plan) => (plan.contract.map(|contract| contract.wage), None),
                Err(err) => (None, Some(err)),
            };
            let same_nation = is_from(member, club);
            let manager = ProposedManager {
                uid: member.uid,
                name: member.name.clone(),
                age: member.age,
                nation: member.nation.clone(),
                nation_uid: member.nation_uid,
                reputation: *reputation,
                same_nation,
                knows: if same_nation { 0 } else { knows(member, club) },
                wage: made.or(asked).unwrap_or(0),
            };
            places.push(ProposedPlace { club: club.clone(), manager: Some(manager), refused });
        }
        places
    }
}

/// Whether someone who has no club would manage one: `Some(true)` for one who would like to best or next best,
/// `Some(false)` for one who has said nothing, none for anyone else.
fn would_manage(member: &StaffSummary) -> Option<bool> {
    if member.is_human || member.shift != 0 || member.job.is_some() {
        return None;
    }
    // A player-manager's wish is the manager's and one more.
    let keen = member.preferred_jobs.iter().any(|&wish| wish & !1 == MANAGER);
    (keen || member.preferred_jobs == [0; 2]).then_some(keen)
}

fn is_from(member: &StaffSummary, club: &ClubSummary) -> bool {
    member.nation_uid.is_some() && member.nation_uid == club.nation_uid
}

/// Which of `candidates` takes each of `clubs`, by his place among them, for the module's notes to say how: the best
/// match of all first. `knows` says how well someone knows the football of a club's nation, asked only where it can
/// make a difference.
fn match_managers(
    clubs: &[&ClubSummary],
    candidates: &[Candidate],
    request: &ManagersRequest,
    knows: &mut impl FnMut(&StaffSummary, &ClubSummary) -> u8,
) -> Vec<Option<usize>> {
    let without: HashSet<(u32, u32)> = request.without.iter().map(|a| (a.club, a.manager)).collect();
    let suits = |candidate: &Candidate, club: &ClubSummary| {
        candidate.member.woman.is_none_or(|woman| woman == club.women)
            && !without.contains(&(club.uid, candidate.member.uid))
    };
    let mut taken = vec![false; candidates.len()];
    let mut matched = vec![None; clubs.len()];
    for kept in &request.keep {
        let club = clubs.iter().position(|club| club.uid == kept.club);
        let candidate = candidates.iter().position(|candidate| candidate.member.uid == kept.manager);
        if let (Some(club), Some(candidate)) = (club, candidate)
            && matched[club].is_none()
            && !taken[candidate]
            && suits(&candidates[candidate], clubs[club])
        {
            (matched[club], taken[candidate]) = (Some(candidate), true);
        }
    }
    // The nearest to a club of those left: how far off, the club and the candidate.
    let mut nearest = |at: usize, taken: &[bool]| {
        let club = clubs[at];
        let mut best: Option<(i32, usize)> = None;
        for (i, candidate) in candidates.iter().enumerate() {
            if taken[i] || !suits(candidate, club) {
                continue;
            }
            let apart = i32::from(candidate.reputation.abs_diff(club.reputation.unwrap_or(0)));
            let apart = apart + if candidate.keen { 0 } else { NOT_SAID };
            let nearer = |off: i32| best.is_none_or(|(least, _)| off < least);
            let off = if is_from(candidate.member, club) {
                apart - SAME_NATION
            } else if nearer(apart - KNOWN * MOST_KNOWN) {
                apart - KNOWN * i32::from(knows(candidate.member, club)).min(MOST_KNOWN)
            } else {
                continue;
            };
            if nearer(off) {
                best = Some((off, i));
            }
        }
        best.map(|(off, candidate)| Reverse((off, at, candidate)))
    };
    let open: Vec<usize> = (0..clubs.len()).filter(|&at| matched[at].is_none()).collect();
    let mut waiting: BinaryHeap<_> = open.into_iter().filter_map(|at| nearest(at, &taken)).collect();
    while let Some(Reverse((_, club, candidate))) = waiting.pop() {
        if taken[candidate] {
            // He went to a club he suits better: the next one for this club waits his turn.
            waiting.extend(nearest(club, &taken));
        } else {
            (matched[club], taken[candidate]) = (Some(candidate), true);
        }
    }
    matched
}

#[cfg(test)]
mod tests {
    use super::*;

    fn club(uid: u32, reputation: u16, nation: u32) -> ClubSummary {
        ClubSummary {
            uid,
            name: format!("Club {uid}"),
            short_name: None,
            women: false,
            reputation: Some(reputation),
            founded: None,
            nation: None,
            nation_uid: Some(nation),
            league: None,
            league_uid: None,
            league_nation: None,
            colours: None,
            address: 0,
        }
    }

    fn manager(uid: u32, nation: u32) -> StaffSummary {
        StaffSummary {
            nation_uid: Some(nation),
            preferred_jobs: [MANAGER, 20],
            woman: Some(false),
            ..StaffSummary::test(uid, "Someone")
        }
    }

    /// Who goes to each club, by UID: `people` with their reputations, `knows` whoever knows every nation, and how well.
    fn matched(
        clubs: &[ClubSummary],
        people: &[(StaffSummary, u16)],
        request: &ManagersRequest,
        knows: (u32, u8),
    ) -> Vec<Option<u32>> {
        let candidates: Vec<Candidate> = people
            .iter()
            .filter_map(|(member, reputation)| {
                Some(Candidate { member, reputation: *reputation, keen: would_manage(member)? })
            })
            .collect();
        let clubs: Vec<&ClubSummary> = clubs.iter().collect();
        let mut asked = |member: &StaffSummary, _: &ClubSummary| if member.uid == knows.0 { knows.1 } else { 0 };
        let found = match_managers(&clubs, &candidates, request, &mut asked);
        found.into_iter().map(|at| at.map(|at| candidates[at].member.uid)).collect()
    }

    const NOBODY: (u32, u8) = (0, 0);

    #[test]
    fn each_club_gets_the_nearest_in_reputation_and_nobody_goes_twice() {
        let clubs = [club(1, 7000, 1), club(2, 6900, 1), club(3, 3100, 1)];
        let people = [(manager(10, 2), 6800), (manager(11, 2), 5000), (manager(12, 2), 3100)];
        // The first one is nearest to both of the first clubs, and nearer to the second: the first takes the next.
        let every = ManagersRequest::default();
        assert_eq!(matched(&clubs, &people, &every, NOBODY), [Some(11), Some(10), Some(12)]);
        // Fewer managers than clubs: a club goes without.
        assert_eq!(matched(&clubs, &people[..2], &every, NOBODY), [None, Some(10), Some(11)]);
    }

    #[test]
    fn someone_from_the_nation_or_who_knows_it_counts_as_nearer() {
        let clubs = [club(1, 6000, 1)];
        let every = ManagersRequest::default();
        let people = |home: u16| [(manager(10, 2), 6000), (manager(11, 1), home), (manager(12, 3), 5700)];
        assert_eq!(matched(&clubs, &people(5100), &every, NOBODY), [Some(11)]);
        assert_eq!(matched(&clubs, &people(4900), &every, NOBODY), [Some(10)]);
        assert_eq!(matched(&clubs, &people(4900), &every, (12, 100)), [Some(12)]);
        assert_eq!(matched(&clubs, &people(4900), &every, (12, 50)), [Some(10)]);
    }

    #[test]
    fn only_those_who_would_manage_are_proposed() {
        let wishes = |jobs| StaffSummary { preferred_jobs: jobs, ..manager(1, 1) };
        assert_eq!(would_manage(&wishes([20, MANAGER])), Some(true));
        // A player-manager's wish, nothing said, a scout's, and a player who would go on playing.
        assert_eq!(would_manage(&wishes([MANAGER + 1, 0])), Some(true));
        assert_eq!(would_manage(&wishes([0, 0])), Some(false));
        assert_eq!(would_manage(&wishes([14, 0])), None);
        assert_eq!(would_manage(&wishes([1, 0])), None);
        assert_eq!(would_manage(&StaffSummary { job: Some(2), ..manager(1, 1) }), None);
        assert_eq!(would_manage(&StaffSummary { is_human: true, ..manager(1, 1) }), None);

        // One who has said nothing comes after one who would, unless the other is a good deal further off.
        let silent = StaffSummary { preferred_jobs: [0; 2], ..manager(10, 2) };
        let every = ManagersRequest::default();
        let people = |keen: u16| [(silent.clone(), 5000), (manager(11, 2), keen)];
        assert_eq!(matched(&[club(1, 5000, 1)], &people(4000), &every, NOBODY), [Some(11)]);
        assert_eq!(matched(&[club(1, 5000, 1)], &people(3000), &every, NOBODY), [Some(10)]);
        // Men for a men's club.
        let woman = StaffSummary { woman: Some(true), ..manager(12, 1) };
        assert_eq!(matched(&[club(1, 5000, 1)], &[(woman, 5000)], &every, NOBODY), [None]);
    }

    #[test]
    fn asking_for_someone_else_leaves_the_other_clubs_as_they_are() {
        let clubs = [club(1, 7000, 1), club(2, 5000, 1)];
        let people = [(manager(10, 2), 7000), (manager(11, 2), 5000), (manager(12, 2), 4000)];
        let every = ManagersRequest::default();
        assert_eq!(matched(&clubs, &people, &every, NOBODY), [Some(10), Some(11)]);
        // Someone else for the first club: the second one's manager would be next, but stays where he is.
        let at = |club, manager| Appointment { club, manager };
        let another = ManagersRequest { keep: vec![at(2, 11)], without: vec![at(1, 10)], ..every };
        assert_eq!(matched(&clubs, &people, &another, NOBODY), [Some(12), Some(11)]);
        // One kept at two clubs, or at a club he is not to go to, is not kept at the second or at that one.
        let twice = ManagersRequest { keep: vec![at(2, 10), at(1, 10)], ..Default::default() };
        assert_eq!(matched(&clubs, &people, &twice, NOBODY), [Some(11), Some(10)]);
        let refused = ManagersRequest { keep: vec![at(1, 10)], without: vec![at(1, 10)], ..Default::default() };
        assert_eq!(matched(&clubs, &people, &refused, NOBODY), [Some(12), Some(11)]);
    }
}
