//! The clubs whose first team has no manager.
//!
//! A senior team points at its manager in its place for one (see `staff_move.rs`), which is empty at seven clubs in ten
//! of a save and more: those of the leagues the save does not play, for which the game keeps no staff at all
//! (docs/recon/fm27-staff.md). They are not waiting for a manager, and nobody could be signed for them, as a contract is
//! modelled on one of the club's own. So a club counts as being without a manager only where the game keeps staff for
//! it: someone under a full contract there, in a job the editor gives. That goes for a B team the game keeps as a club
//! of its own as for any other club. The board does not count, as it is all that many a small club has.
//!
//! A club whose place cannot be read is not one of them, nor is one a human manager runs.

use std::collections::HashSet;

use crate::clubs::{ClubIndex, ClubSummary};
use crate::session::Session;
use crate::staff::StaffSummary;
use crate::staff_move::post_of;

impl Session {
    /// The clubs without a manager (see the module's notes), by their UIDs in order: of `clubs`, with `staff` all the
    /// staff there are. The managers' places are read from the game now, some thousands of them; none are where the
    /// layout does not place them.
    pub fn clubs_without_manager<'a>(
        &self,
        clubs: &ClubIndex,
        staff: impl IntoIterator<Item = &'a StaffSummary>,
    ) -> Vec<u32> {
        if self.layout.team.manager.is_none() {
            return Vec::new();
        }
        let mut vacant: Vec<u32> = staffed_clubs(staff)
            .into_iter()
            .filter(|&uid| clubs.get(uid).is_some_and(|club| self.lacks_manager(club)))
            .collect();
        vacant.sort_unstable();
        vacant
    }

    /// Whether the senior team of `club` has no one in its place for a manager; not where that cannot be read.
    fn lacks_manager(&self, club: &ClubSummary) -> bool {
        self.layout.team.manager.is_some() && matches!(self.club_manager(club), Ok(None))
    }
}

/// The clubs the game keeps staff for (see the module's notes), but for those human managers run.
fn staffed_clubs<'a>(staff: impl IntoIterator<Item = &'a StaffSummary>) -> HashSet<u32> {
    let (mut staffed, mut managed) = (HashSet::new(), HashSet::new());
    for member in staff {
        let Some(club) = member.club_uid else {
            continue;
        };
        if member.is_human {
            managed.insert(club);
        } else if member.contract_expires.is_some() && member.job.is_some_and(|job| post_of(job).is_some()) {
            staffed.insert(club);
        }
    }
    staffed.retain(|club| !managed.contains(club));
    staffed
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::date::FmDate;

    fn at(club: u32, job: u8) -> StaffSummary {
        StaffSummary {
            club_uid: Some(club),
            job: Some(job),
            contract_expires: Some(FmDate { year: 2028, month: 6, day: 30 }),
            ..StaffSummary::test(club * 100 + u32::from(job), "Someone")
        }
    }

    #[test]
    fn only_clubs_the_game_keeps_staff_for_can_lack_a_manager() {
        let staff = [
            at(1, 2),
            at(1, 14),
            // A chairperson alone, and a doctor on a contract without dates: nobody could be signed there.
            at(2, 4),
            StaffSummary { contract_expires: None, ..at(3, 46) },
            // A human manager's club, whatever staff it has.
            at(4, 20),
            StaffSummary { is_human: true, ..at(4, 16) },
            StaffSummary::test(9, "No club"),
        ];
        assert_eq!(staffed_clubs(&staff), HashSet::from([1]));
    }

    /// Clubs laid out in memory of the test's own as the game lays them out (see `Session::over`): Windows only.
    #[cfg(windows)]
    #[test]
    fn a_club_lacks_a_manager_only_while_its_place_reads_as_empty() {
        use crate::session::Blocks;

        let memory = Blocks::new(5);
        let process = fmlibre_mem::Process::open_read_write(std::process::id()).expect("open this process");
        let session = Session::over(process, crate::layout_for(27).expect("FM27 layout"));
        let (club, senior, teams, manager) = (memory.at(0), memory.at(1), memory.at(2), memory.at(3));
        let place = senior + session.layout.team.manager.expect("placed on Windows");
        session.put_pointer(teams, senior);
        for (offset, end) in [(0, teams), (8, teams + 8), (16, teams + 8)] {
            session.put_pointer(club + session.layout.club.teams + offset, end);
        }
        session.put_pointer(senior + session.layout.team.club, club);
        // The second club has no teams that read as any.
        let clubs = ClubIndex::new(vec![
            ClubSummary { address: club, ..ClubSummary::test(1, "Parma") },
            ClubSummary { address: memory.at(4), ..ClubSummary::test(2, "Unread") },
        ]);
        let staff = [at(1, 2), at(2, 2)];
        assert_eq!(session.clubs_without_manager(&clubs, &staff), [1]);
        session.put_pointer(place, manager);
        assert!(session.clubs_without_manager(&clubs, &staff).is_empty());
        // The game keeps no staff there: not a place to fill.
        session.put_pointer(place, 0);
        assert!(session.clubs_without_manager(&clubs, &staff[1..]).is_empty());
        std::hint::black_box(&memory);
    }
}
