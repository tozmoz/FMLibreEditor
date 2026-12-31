//! A player's current injuries and bans, and healing and lifting them.
//!
//! A player who was ever injured points at an injury record whose first field is the list
//! `(begin, end, capacity)` of his current injuries (see [`InjuryLayout`]). When he gets over
//! them the game empties that list and keeps the record: on the test save 5,354 players had an
//! empty list and 2,563 one injury. Healing does what the game does, and empties the list; the
//! injuries themselves are left where they are, unlisted, and come back with an undo.
//!
//! The same record lists his other absences: his bans, and others such as a call-up (see
//! [`BanLayout`]). A ban the game is done with leaves that list. Lifting his bans takes them out
//! of it the same way, and keeps the other absences.
//!
//! The injuries that keep coming back to him are no list: the player's own object has three places
//! for them, which the game never empties by itself. Removing them leaves each place as the game
//! has it for a player without one (docs/recon/fm27-injuries.md).

use fmlibre_mem::is_user_pointer;
use serde::Serialize;

use crate::date::FmDate;
use crate::players::PlayerSummary;
use crate::profile::{BanLayout, InjuryLayout};
use crate::session::Session;
use crate::text::read_fm_string;
use crate::transfer::{MoveError, Patch, Patches};

/// The longest list of current injuries, or of absences, the editor reads.
const MOST_INJURIES: u64 = 16;

/// What marks an entry of the list of absences as a ban.
const BAN: u16 = 0xFFFF;

/// How many injuries that keep coming back the game holds for a player, each in a place of 4 bytes.
pub(crate) const RECURRING_PLACES: usize = 3;

/// What a place without one holds: no kind of injury, and neither side of the body.
const NO_RECURRING: [u8; 4] = [0xFF, 0xFF, 0x00, 0xC0];

/// More kinds of injury than the game has, which is 136.
const MOST_KINDS: u16 = 1_000;

/// One current injury, as the profile shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Injury {
    /// The game's name for it, in the game's language, e.g. "omurgada zedelenme".
    pub name: Option<String>,
    pub started: Option<FmDate>,
    /// When he is expected back, at the soonest and at the latest.
    pub back_soonest: Option<FmDate>,
    pub back_latest: Option<FmDate>,
}

/// Healing worked out: the writes that empty the player's list of current injuries.
#[derive(Debug, Clone)]
pub struct HealPlan {
    pub player: u32,
    /// How many injuries he gets over.
    pub injuries: usize,
    patches: Vec<Patch>,
}

/// Healing that was written: what undoing it takes.
#[derive(Debug, Clone)]
pub struct Healed {
    pub player: u32,
    pub injuries: usize,
    patches: Vec<Patch>,
}

/// One current ban, as the profile shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Ban {
    pub started: Option<FmDate>,
    /// How many matches he still has to miss.
    pub matches: u8,
}

/// Lifting worked out: the writes that take the player's bans out of his list of absences.
#[derive(Debug, Clone)]
pub struct LiftPlan {
    pub player: u32,
    /// How many bans are lifted.
    pub bans: usize,
    patches: Vec<Patch>,
}

/// Lifting that was written: what undoing it takes.
#[derive(Debug, Clone)]
pub struct Lifted {
    pub player: u32,
    pub bans: usize,
    patches: Vec<Patch>,
}

/// An injury that keeps coming back to a player, as the profile shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecurringInjury {
    /// The game's name for it, in the game's language, e.g. "calf strain".
    pub name: Option<String>,
    /// How many times he has had it.
    pub times: u8,
}

/// Removing worked out: the write that empties the player's places for injuries that keep coming back.
#[derive(Debug, Clone)]
pub struct RecurringPlan {
    pub player: u32,
    /// How many recurring injuries are removed.
    pub injuries: usize,
    patches: Vec<Patch>,
}

/// Removing that was written: what undoing it takes.
#[derive(Debug, Clone)]
pub struct RecurringRemoved {
    pub player: u32,
    pub injuries: usize,
    patches: Vec<Patch>,
}

/// A list of a player's injury record: where its header is, and its records.
struct InjuryList {
    header: u64,
    begin: u64,
    end: u64,
    records: Vec<u64>,
}

/// The entries of a list as its block holds them.
fn entry_bytes(entries: &[u64]) -> Vec<u8> {
    entries.iter().flat_map(|entry| entry.to_le_bytes()).collect()
}

impl Session {
    /// The current injuries of `player`, read now.
    pub fn injuries(&self, player: &PlayerSummary) -> Result<Vec<Injury>, MoveError> {
        let Some(list) = self.injury_list(player)? else {
            return Ok(Vec::new());
        };
        list.records.iter().map(|&record| self.read_injury(record, &self.layout.injury)).collect()
    }

    /// How many current injuries `player` has; none when his list does not check out.
    pub(crate) fn injury_count(&self, player: &PlayerSummary) -> usize {
        self.injury_list(player).ok().flatten().map_or(0, |list| list.records.len())
    }

    /// Whether `player` is injured now and banned now, as the list's filters ask; a list that does not check out counts
    /// as neither, so a filter over it never widens to everyone.
    pub fn medical_flags(&self, player: &PlayerSummary) -> (bool, bool) {
        let injured = self.injury_list(player).ok().flatten().is_some_and(|list| !list.records.is_empty());
        let banned = self.absence_list(player).ok().flatten().is_some_and(|list| {
            list.records.iter().any(|&entry| matches!(self.read_ban(entry, &self.layout.ban), Ok(Some(_))))
        });
        (injured, banned)
    }

    /// Works out healing every current injury of `player`. Nothing is written.
    pub fn plan_heal(&self, player: &PlayerSummary) -> Result<HealPlan, MoveError> {
        let list = self.injury_list(player)?.filter(|list| !list.records.is_empty()).ok_or(MoveError::NotInjured)?;
        let mut patches = Patches::default();
        // The list ends where it begins; the injuries it held stay in its block, unlisted.
        patches.push(list.header + 8, list.end.to_le_bytes(), list.begin.to_le_bytes());
        patches.0.push(Patch::kept(list.begin, &entry_bytes(&list.records)));
        Ok(HealPlan { player: player.uid, injuries: list.records.len(), patches: patches.0 })
    }

    /// Writes planned healing, each write only over what the plan found.
    pub fn apply_heal(&self, plan: &HealPlan) -> Result<Healed, MoveError> {
        self.apply_patches(&plan.patches)?;
        Ok(Healed { player: plan.player, injuries: plan.injuries, patches: plan.patches.clone() })
    }

    /// Lists the injuries again, provided the list and the places they had in its block are still as the healing left
    /// them: once the game has put a new injury there, the list may be empty again, but the old ones are gone.
    pub fn undo_heal(&self, done: &Healed) -> Result<(), MoveError> {
        self.undo_patches(&done.patches)
    }

    /// The current bans of `player`, read now.
    pub fn bans(&self, player: &PlayerSummary) -> Result<Vec<Ban>, MoveError> {
        let Some(list) = self.absence_list(player)? else {
            return Ok(Vec::new());
        };
        list.records.iter().filter_map(|&entry| self.read_ban(entry, &self.layout.ban).transpose()).collect()
    }

    /// How many current bans `player` has; none when his list does not check out.
    pub(crate) fn ban_count(&self, player: &PlayerSummary) -> usize {
        self.bans(player).map_or(0, |bans| bans.len())
    }

    /// Works out lifting every current ban of `player`. Nothing is written.
    pub fn plan_lift_bans(&self, player: &PlayerSummary) -> Result<LiftPlan, MoveError> {
        let list = self.absence_list(player)?.ok_or(MoveError::NotBanned)?;
        let mut kept = Vec::new();
        for &entry in &list.records {
            if self.read_ban(entry, &self.layout.ban)?.is_none() {
                kept.push(entry);
            }
        }
        let bans = list.records.len() - kept.len();
        if bans == 0 {
            return Err(MoveError::NotBanned);
        }
        let mut patches = Patches::default();
        // The absences he keeps move to the front, and the list ends after them; the bans stay in its block, unlisted.
        patches.push(list.begin, entry_bytes(&list.records[..kept.len()]), entry_bytes(&kept));
        let end = list.begin + 8 * kept.len() as u64;
        patches.push(list.header + 8, list.end.to_le_bytes(), end.to_le_bytes());
        patches.0.push(Patch::kept(end, &entry_bytes(&list.records[kept.len()..])));
        Ok(LiftPlan { player: player.uid, bans, patches: patches.0 })
    }

    /// Writes planned lifting, each write only over what the plan found.
    pub fn apply_lift_bans(&self, plan: &LiftPlan) -> Result<Lifted, MoveError> {
        self.apply_patches(&plan.patches)?;
        Ok(Lifted { player: plan.player, bans: plan.bans, patches: plan.patches.clone() })
    }

    /// Lists the bans again, provided the list and the places after its end are still as the lifting left them (see
    /// [`Session::undo_heal`]).
    pub fn undo_lift_bans(&self, done: &Lifted) -> Result<(), MoveError> {
        self.undo_patches(&done.patches)
    }

    /// The injuries that keep coming back to `player`, read now; `None` where the layout does not place them.
    pub fn recurring_injuries(&self, player: &PlayerSummary) -> Result<Option<Vec<RecurringInjury>>, MoveError> {
        let Some((_, places)) = self.recurring_places(player)? else {
            return Ok(None);
        };
        let held = recurring_in(&places).ok_or(MoveError::NotListed)?;
        // A place names the kind by its row in the game's table of them.
        let kinds = if held.is_empty() { Vec::new() } else { self.table("INJURY").unwrap_or_default() };
        let read = |(row, times): (u16, u8)| {
            let name = kinds.get(usize::from(row)).and_then(|&kind| self.kind_name(kind));
            RecurringInjury { name, times }
        };
        Ok(Some(held.into_iter().map(read).collect()))
    }

    /// Works out removing every injury that keeps coming back to `player`. Nothing is written.
    pub fn plan_remove_recurring(&self, player: &PlayerSummary) -> Result<RecurringPlan, MoveError> {
        let (at, places) = self.recurring_places(player)?.ok_or(MoveError::NoRecurringInjury)?;
        let injuries = recurring_in(&places).ok_or(MoveError::NotListed)?.len();
        if injuries == 0 {
            return Err(MoveError::NoRecurringInjury);
        }
        let mut patches = Patches::default();
        patches.push(at, places, NO_RECURRING.repeat(RECURRING_PLACES));
        Ok(RecurringPlan { player: player.uid, injuries, patches: patches.0 })
    }

    /// Writes planned removing, only over what the plan found.
    pub fn apply_remove_recurring(&self, plan: &RecurringPlan) -> Result<RecurringRemoved, MoveError> {
        self.apply_patches(&plan.patches)?;
        Ok(RecurringRemoved { player: plan.player, injuries: plan.injuries, patches: plan.patches.clone() })
    }

    /// Puts the recurring injuries back, provided the game has not given him another since.
    pub fn undo_remove_recurring(&self, done: &RecurringRemoved) -> Result<(), MoveError> {
        self.undo_patches(&done.patches)
    }

    /// The places of `player` for injuries that keep coming back: where they are, and what they hold. `None` where the
    /// layout does not place them.
    fn recurring_places(&self, player: &PlayerSummary) -> Result<Option<(u64, Vec<u8>)>, MoveError> {
        self.check_player(player)?;
        let Some(offset) = self.layout.player.recurring_injuries else {
            return Ok(None);
        };
        let at = player.address + self.layout.player.at(offset, player.shift);
        Ok(Some((at, self.process.read_bytes(at, 4 * RECURRING_PLACES)?)))
    }

    /// The list of current injuries of `player`, or `None` for a player never injured.
    fn injury_list(&self, player: &PlayerSummary) -> Result<Option<InjuryList>, MoveError> {
        let Some(record) = self.injury_record(player)? else {
            return Ok(None);
        };
        self.record_list(record).map(Some)
    }

    /// The list of absences of `player`, or `None` for a player who has no injury record.
    fn absence_list(&self, player: &PlayerSummary) -> Result<Option<InjuryList>, MoveError> {
        let Some(record) = self.injury_record(player)? else {
            return Ok(None);
        };
        self.record_list(record + self.layout.ban.list).map(Some)
    }

    /// The injury record of `player`, or `None` for a player who has none.
    fn injury_record(&self, player: &PlayerSummary) -> Result<Option<u64>, MoveError> {
        self.check_player(player)?;
        let record = self.process.read_u64(player.address + self.layout.player.injuries)?;
        Ok(is_user_pointer(record).then_some(record))
    }

    /// Whether `player` is still where he was read.
    fn check_player(&self, player: &PlayerSummary) -> Result<(), MoveError> {
        let p = &self.layout.player;
        if self.process.read_u32(player.address + p.at(p.uid, player.shift))? != player.uid {
            return Err(MoveError::Moved { uid: player.uid });
        }
        Ok(())
    }

    /// The list whose header is at `header` in an injury record.
    fn record_list(&self, header: u64) -> Result<InjuryList, MoveError> {
        let begin = self.process.read_u64(header)?;
        let end = self.process.read_u64(header + 8)?;
        if begin == end {
            return Ok(InjuryList { header, begin, end, records: Vec::new() });
        }
        if !is_user_pointer(begin) || end < begin || !(end - begin).is_multiple_of(8) || end - begin > 8 * MOST_INJURIES
        {
            return Err(MoveError::NotListed);
        }
        let bytes = self.process.read_bytes(begin, (end - begin) as usize)?;
        let records: Vec<u64> = bytes.as_chunks::<8>().0.iter().map(|word| u64::from_le_bytes(*word)).collect();
        if !records.iter().all(|&record| is_user_pointer(record)) {
            return Err(MoveError::NotListed);
        }
        Ok(InjuryList { header, begin, end, records })
    }

    /// The ban `entry` of a list of absences is, or `None` for another absence.
    fn read_ban(&self, entry: u64, b: &BanLayout) -> Result<Option<Ban>, MoveError> {
        let bytes = self.process.read_bytes(entry, b.end() as usize)?;
        let u16_at = |offset: u64| u16::from_le_bytes([bytes[offset as usize], bytes[offset as usize + 1]]);
        if u16_at(b.marker) != BAN {
            return Ok(None);
        }
        let started = FmDate::from_raw(u16_at(b.started), u16_at(b.started + 2));
        Ok(Some(Ban { started, matches: bytes[b.matches as usize] }))
    }

    fn read_injury(&self, record: u64, i: &InjuryLayout) -> Result<Injury, MoveError> {
        let bytes = self.process.read_bytes(record, i.end() as usize)?;
        let u16_at = |offset: u64| u16::from_le_bytes([bytes[offset as usize], bytes[offset as usize + 1]]);
        let kind = u64::from_le_bytes(bytes[i.kind as usize..i.kind as usize + 8].try_into().expect("8 bytes"));
        let name = self.kind_name(kind);
        let started = FmDate::from_raw(u16_at(i.started), u16_at(i.started + 2));
        let after = |days: u16| started.map(|date| date.plus_days(i64::from(days)));
        Ok(Injury { name, started, back_soonest: after(u16_at(i.shortest)), back_latest: after(u16_at(i.longest)) })
    }

    /// The game's name for the kind of injury at `kind`.
    fn kind_name(&self, kind: u64) -> Option<String> {
        if !is_user_pointer(kind) {
            return None;
        }
        read_fm_string(&self.process, self.process.read_u64(kind + self.layout.injury.kind_name).ok()?)
    }
}

/// The kind, by its row, and the times of each injury that `places` hold; `None` for bytes the game does not leave
/// there.
fn recurring_in(places: &[u8]) -> Option<Vec<(u16, u8)>> {
    let held = places.as_chunks::<4>().0.iter().filter(|&&place| place != NO_RECURRING);
    held.map(|&[low, high, times, _]| {
        let row = u16::from_le_bytes([low, high]);
        (row < MOST_KINDS && times > 0).then_some((row, times))
    })
    .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Places as the game leaves them: Peter Pokorný's one, a player without any, and what is no such place.
    #[test]
    fn a_place_holds_a_kind_and_how_often() {
        let none = NO_RECURRING;
        let places = |held: [[u8; 4]; 3]| recurring_in(held.as_flattened());
        assert_eq!(places([none; 3]), Some(vec![]));
        assert_eq!(places([[0x47, 0x00, 0x02, 0x4E], none, none]), Some(vec![(0x47, 2)]));
        assert_eq!(places([[0, 0, 1, 0xC0], [0x87, 0, 14, 0x9E], none]), Some(vec![(0, 1), (0x87, 14)]));
        // Zeroes, a kind there cannot be, one he never had, and none with a count.
        for wrong in [[0; 4], [0xE8, 0x03, 1, 0xC0], [0x47, 0, 0, 0x4E], [0xFF, 0xFF, 1, 0xC0]] {
            assert_eq!(places([none, wrong, none]), None);
        }
    }

    /// Recurring injuries read, removed and put back in memory of the test's own (see `Session::over`): Windows only.
    #[cfg(windows)]
    #[test]
    fn recurring_injuries_are_removed_and_put_back() {
        use crate::session::Blocks;
        use fmlibre_mem::Process;

        let memory = Blocks::new(4);
        let process = Process::open_read_write(std::process::id()).expect("the test opens its own process");
        let session = Session::over(process, crate::layout_for(27).expect("FM27 layout")).unlocked();
        let p = &session.layout.player;
        // A player-coach, whose person block is further on: his places are where any player's are.
        let mut player = PlayerSummary::test(29_165_656, "A");
        (player.address, player.shift) = (memory.at(0), 0xF8);
        session.put(player.address + p.at(p.uid, player.shift), &player.uid.to_le_bytes());
        let at = player.address + p.recurring_injuries.expect("placed");
        let held = [[1, 0, 2, 0x4E], [2, 0, 1, 0xC0], NO_RECURRING].concat();
        session.put(at, &held);
        // The table of the kinds, whose third the game has no name for.
        let (kinds, name) = ([memory.at(1), memory.at(1) + 0x78, memory.at(1) + 0xF0], memory.at(2));
        session.put(name, b"\x0B\x00\x00\x00calf strain\0");
        session.put_pointer(kinds[1] + session.layout.injury.kind_name, name);
        session.lay_out_table("INJURY", memory.at(3), &kinds);

        let injury = |name: Option<&str>, times| RecurringInjury { name: name.map(str::to_owned), times };
        let both = Some(vec![injury(Some("calf strain"), 2), injury(None, 1)]);
        assert_eq!(session.recurring_injuries(&player).expect("read"), both);
        let done = session.apply_remove_recurring(&session.plan_remove_recurring(&player).expect("two")).expect("room");
        assert_eq!((done.player, done.injuries), (player.uid, 2));
        assert_eq!(session.recurring_injuries(&player).expect("read"), Some(vec![]));
        assert!(matches!(session.plan_remove_recurring(&player), Err(MoveError::NoRecurringInjury)));
        // The game gives him another before the undo: it stays. Then they come back as they were.
        session.put(at, &[0, 0, 1, 0xC0]);
        assert!(matches!(session.undo_remove_recurring(&done), Err(MoveError::Changed { .. })));
        session.put(at, &NO_RECURRING);
        session.undo_remove_recurring(&done).expect("still empty");
        assert_eq!(session.process.read_bytes(at, 12).expect("the test's own"), held);
        assert_eq!(session.recurring_injuries(&player).expect("read"), both);

        // Bytes the game does not leave there are neither shown nor written over, and another player is not him.
        session.put(at + 4, &[0; 4]);
        assert!(matches!(session.recurring_injuries(&player), Err(MoveError::NotListed)));
        assert!(matches!(session.plan_remove_recurring(&player), Err(MoveError::NotListed)));
        let other = PlayerSummary { uid: 1, ..player };
        assert!(matches!(session.recurring_injuries(&other), Err(MoveError::Moved { uid: 1 })));
    }
}

/// Healing and lifting in memory of the test's own, laid out as the game lays it out (see `Session::over`): Windows
/// only.
#[cfg(all(test, windows))]
mod memory_tests {
    use super::*;
    use crate::session::Blocks;
    use fmlibre_mem::Process;

    /// A player in block 0 and his injury record in block 1; the block of the list a test fills is block 2, with room
    /// for four, and the entries are in block 3.
    struct World {
        memory: Blocks,
        session: Session,
        player: PlayerSummary,
    }

    impl World {
        fn new() -> Self {
            let memory = Blocks::new(4);
            let process = Process::open_read_write(std::process::id()).expect("the test opens its own process");
            let session = Session::over(process, crate::layout_for(27).expect("FM27 layout"));
            let player = PlayerSummary { address: memory.at(0), ..PlayerSummary::test(11, "A player") };
            let p = &session.layout.player;
            session.put(player.address + p.at(p.uid, player.shift), &player.uid.to_le_bytes());
            session.put_pointer(player.address + p.injuries, memory.at(1));
            Self { memory, session, player }
        }

        /// The header of the list of injuries, and of the list of absences.
        fn injuries(&self) -> u64 {
            self.memory.at(1)
        }

        fn absences(&self) -> u64 {
            self.memory.at(1) + self.session.layout.ban.list
        }

        /// The record of the entry `n`.
        fn entry(&self, n: u64) -> u64 {
            self.memory.at(3) + 0x40 * n
        }

        /// Makes the entry `n` a ban, or another absence.
        fn absence(&self, n: u64, ban: bool) {
            let marker = if ban { BAN } else { 0 };
            self.session.put(self.entry(n) + self.session.layout.ban.marker, &marker.to_le_bytes());
        }

        /// Has the list at `header` hold the entries `held`, as the game does: what is past its end stays.
        fn hold(&self, header: u64, held: &[u64]) {
            let block = self.memory.at(2);
            for (place, &n) in held.iter().enumerate() {
                self.session.put_pointer(block + 8 * place as u64, self.entry(n));
            }
            for (at, value) in [(0, block), (8, block + 8 * held.len() as u64), (16, block + 32)] {
                self.session.put_pointer(header + at, value);
            }
        }

        /// The entries the list at `header` holds.
        fn held(&self, header: u64) -> Vec<u64> {
            let list = self.session.record_list(header).expect("the list");
            list.records.iter().map(|record| (record - self.entry(0)) / 0x40).collect()
        }

        // Written without the checks of a whole game, which `apply_heal` and `apply_lift_bans` ask for.
        fn heal(&self) -> Healed {
            let plan = self.session.plan_heal(&self.player).expect("a plan");
            self.session.write_patches(&plan.patches).expect("healed");
            Healed { player: plan.player, injuries: plan.injuries, patches: plan.patches }
        }

        fn lift(&self) -> Lifted {
            let plan = self.session.plan_lift_bans(&self.player).expect("a plan");
            self.session.write_patches(&plan.patches).expect("lifted");
            Lifted { player: plan.player, bans: plan.bans, patches: plan.patches }
        }
    }

    #[test]
    fn healed_injuries_come_back_with_an_undo() {
        let world = World::new();
        world.hold(world.injuries(), &[0, 1]);
        let done = world.heal();
        assert_eq!((done.injuries, world.held(world.injuries())), (2, vec![]));
        world.session.undo_heal(&done).expect("undone");
        assert_eq!(world.held(world.injuries()), [0, 1]);
    }

    #[test]
    fn healing_is_not_undone_once_the_game_reused_the_list() {
        let world = World::new();
        world.hold(world.injuries(), &[0, 1]);
        let done = world.heal();
        // A new injury, then he is over it: the list ends where it begins again.
        world.hold(world.injuries(), &[2]);
        world.hold(world.injuries(), &[]);
        assert!(matches!(world.session.undo_heal(&done), Err(MoveError::Changed { .. })));
        assert!(world.held(world.injuries()).is_empty());
    }

    #[test]
    fn lifted_bans_come_back_with_an_undo() {
        let world = World::new();
        for (n, ban) in [(0, true), (1, false), (2, true)] {
            world.absence(n, ban);
        }
        world.hold(world.absences(), &[0, 1, 2]);
        let done = world.lift();
        assert_eq!((done.bans, world.held(world.absences())), (2, vec![1]));
        world.session.undo_lift_bans(&done).expect("undone");
        assert_eq!(world.held(world.absences()), [0, 1, 2]);
    }

    #[test]
    fn lifting_is_not_undone_once_the_game_reused_the_list() {
        // Every entry a ban, and one absence kept in front of the new ban.
        for (before, kept) in [(vec![0, 2], vec![]), (vec![0, 1, 2], vec![1])] {
            let world = World::new();
            for (n, ban) in [(0, true), (1, false), (2, true), (3, true)] {
                world.absence(n, ban);
            }
            world.hold(world.absences(), &before);
            let done = world.lift();
            assert_eq!(world.held(world.absences()), kept);
            // A new ban, then he has served it.
            world.hold(world.absences(), &[kept.as_slice(), &[3]].concat());
            world.hold(world.absences(), &kept);
            assert!(matches!(world.session.undo_lift_bans(&done), Err(MoveError::Changed { .. })));
            assert_eq!(world.held(world.absences()), kept);
        }
    }
}
