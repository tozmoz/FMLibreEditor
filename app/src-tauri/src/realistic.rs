//! The realistic career mode of the career the game has loaded (see `fmlibre_core::RealisticRules`): its rules, kept in
//! a file for each career, the rows of the lists covered as they say, the commands they refuse, and the report of what
//! the editor changed in the career.
//!
//! The rows are covered in place once the lists are read, after the record of the players' development has had their
//! values: from then on nothing the window asks of the lists knows more than the user. When the rules change, the lists
//! are to be read again, which the window does with its Reload.

use std::collections::{BTreeMap, HashSet};
use std::sync::atomic::{AtomicU8, Ordering};

use fmlibre_core::{
    ChangeGroup, Counted, FmDate, GroupCount, Lock, MoveError, PlayerSummary, RealisticRules, count_changes,
    fill_scouted,
};
use serde::{Deserialize, Serialize};
use tauri::ipc::Invoke;
use tauri::{Manager, State};

use crate::career_file::CareerFile;
use crate::{AppState, Connection, Entity, Failure, LoggedChange, not_connected, now_ms};

/// The folder in the app's data folder that keeps the careers' rules.
pub(crate) const REALISTIC_FOLDER: &str = "realistic";

/// The rules of the career the game has loaded, and the file they are kept in.
pub(crate) type RealisticFile = CareerFile<RealisticCareer>;

/// A moment of a career: the game's day, where it is known, and when that was, in milliseconds since 1970.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Moment {
    at: u64,
    day: Option<FmDate>,
}

/// What is kept of a career for its realistic mode.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct RealisticCareer {
    pub(crate) rules: RealisticRules,
    /// When it was first switched on.
    since: Option<Moment>,
    /// How often the rules were loosened after that, switching the mode off among it, and when last.
    loosened: usize,
    last_loosened: Option<Moment>,
    /// The changes in force the user cleared from the career's history, by group.
    cleared: BTreeMap<ChangeGroup, usize>,
}

impl RealisticCareer {
    /// Goes by `rules` from `now` on.
    fn go_by(&mut self, rules: RealisticRules, now: Moment) {
        if rules.looser_than(&self.rules) {
            self.loosened += 1;
            self.last_loosened = Some(now);
        }
        if rules.on {
            self.since.get_or_insert(now);
        }
        self.rules = rules;
    }

    /// Goes on from this earlier career in the one `now` is of: by the rules the user has given that one already.
    pub(crate) fn take_from(&mut self, now: Self) {
        for (group, cleared) in now.cleared {
            *self.cleared.entry(group).or_default() += cleared;
        }
        if now.since.is_some() {
            (self.rules, self.since) = (now.rules, self.since.or(now.since));
            self.loosened += now.loosened;
            self.last_loosened = now.last_loosened.or(self.last_loosened);
        }
    }
}

/// The groups of changes closed now, for what may not wait for the connection: a bit for each, by its place in
/// `ChangeGroup::ALL`.
#[derive(Default)]
pub(crate) struct Gate(AtomicU8);

impl Gate {
    pub(crate) fn go_by(&self, rules: &RealisticRules) {
        let closed = ChangeGroup::ALL.iter().enumerate().filter(|(_, group)| rules.closes(**group));
        self.0.store(closed.fold(0, |bits, (place, _)| bits | 1 << place), Ordering::Release);
    }

    /// Why the command `command` is not run now, if it is not: what it changes is closed.
    fn refuses(&self, command: &str) -> Option<Failure> {
        let group = group_of(command)?;
        let place = ChangeGroup::ALL.iter().position(|known| *known == group)?;
        (self.0.load(Ordering::Acquire) >> place & 1 == 1).then(|| closed(group))
    }
}

/// The failure of a change of `group` while the user has closed it.
fn closed(group: ChangeGroup) -> Failure {
    MoveError::Locked(Lock::Closed(group)).into()
}

/// The group of what `command` changes, for the commands that change something larger than a value: the writing of a
/// value asks the rules itself (see `Session::field_lock`), and so do the commands that do several things.
fn group_of(command: &str) -> Option<ChangeGroup> {
    Some(match command {
        "prepare_for_coaching" | "set_nation_knowledge" | "set_tendency" => ChangeGroup::Abilities,
        "change_promise"
        | "heal_player"
        | "lift_bans"
        | "remove_recurring_injuries"
        | "set_captain"
        | "set_team_tactics" => ChangeGroup::Fitness,
        "add_release_clause"
        | "arrange_loan"
        | "arrange_transfer"
        | "build_backroom"
        | "call_off_pending_move"
        | "change_clause"
        | "change_pending_move"
        | "change_staff_job"
        | "extend_contract"
        | "give_work_permit"
        | "make_loan_permanent"
        | "make_moves"
        | "move_club_staff"
        | "move_player"
        | "move_staff"
        | "recall_loan"
        | "register_players"
        | "release_club_staff"
        | "release_player"
        | "release_staff"
        | "remove_clause"
        | "swap_players" => ChangeGroup::Contracts,
        "change_club_record" | "rename_stadium" | "set_league_prizes" => ChangeGroup::Clubs,
        "set_competition_rules" | "set_competition_substitutes" | "set_transfer_window" => ChangeGroup::Competitions,
        "add_tie"
        | "change_tie"
        | "keep_playing"
        | "keep_working"
        | "remove_tie"
        | "rename_player"
        | "rename_staff"
        | "set_bond"
        | "set_international_retirement"
        | "set_language" => ChangeGroup::Personal,
        _ => return None,
    })
}

/// Has `commands` answer the window's calls, but for those the career's rules refuse.
pub(crate) fn gated(commands: impl Fn(Invoke) -> bool + Send + Sync + 'static) -> impl Fn(Invoke) -> bool {
    move |invoke| {
        let state = invoke.message.webview_ref().try_state::<AppState>();
        match state.and_then(|state| state.gate.refuses(invoke.message.command())) {
            Some(failure) => {
                invoke.resolver.reject(failure);
                true
            }
            None => commands(invoke),
        }
    }
}

/// What was changed of one group in the career.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
struct GroupReport {
    group: ChangeGroup,
    #[serde(flatten)]
    count: GroupCount,
    /// How many changes of it the user cleared from the history.
    cleared: usize,
}

/// What the changes `log` and those `cleared` come to, by group: the groups nothing was changed of are left out.
fn report(log: &[LoggedChange], cleared: &BTreeMap<ChangeGroup, usize>) -> Vec<GroupReport> {
    let mut counts = count_changes(log.iter().map(LoggedChange::counted));
    let groups = ChangeGroup::ALL.into_iter().filter_map(|group| {
        let cleared = cleared.get(&group).copied().unwrap_or(0);
        let count = counts.remove(&group).unwrap_or_default();
        (count != GroupCount::default() || cleared > 0).then_some(GroupReport { group, count, cleared })
    });
    groups.collect()
}

/// The career's realistic mode as the window shows it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RealisticView {
    /// As the user gave them.
    rules: RealisticRules,
    /// Whether they can be kept: not in a save with no human manager.
    kept: bool,
    /// How many players the scouts know well; none where their reports are not read in this version of the game.
    scouts: Option<usize>,
    since: Option<Moment>,
    loosened: usize,
    last_loosened: Option<Moment>,
    groups: Vec<GroupReport>,
    /// How often automations changed something, as far as their histories go, and how much is frozen or paced now.
    runs: usize,
    held: usize,
}

impl LoggedChange {
    fn counted(&self) -> Counted<'_> {
        let change = &self.change;
        Counted {
            entity: change.entity,
            uid: change.uid,
            field: &change.field,
            at: self.at,
            undone: self.undone_at.is_some(),
        }
    }
}

impl Connection {
    /// Has the session go by the career's rules. What only the scouts can tell is not asked where their reports are
    /// not read.
    pub(crate) fn go_by_rules(&self) {
        let mut rules = self.realistic.kept.rules.clone();
        rules.scouted_only &= self.scouts.is_some();
        self.session.set_realistic(rules);
    }

    /// Reads what the user's scouts know, and covers the rows of the lists as the career's rules say. Called once the
    /// lists were read and the record of the players' development has had their values.
    pub(crate) fn cover_lists(&mut self) {
        self.covered = true;
        let reports = self.session.scout_reports(self.staff.iter(), &self.players);
        self.scouts = reports.as_ref().map(|reports| reports.values().filter(|view| view.is_well_known()).count());
        fill_scouted(&mut self.players, &reports.unwrap_or_default());
        self.go_by_rules();
        let rules = self.session.realistic();
        if !rules.covers() {
            return;
        }
        self.own_players = self.read_own_players();
        for uid in self.players.iter().map(|player| player.uid).collect::<Vec<u32>>() {
            let known = self.knows(uid);
            self.players.update(uid, |player| rules.cover_player(player, known));
        }
        for uid in self.staff.iter().map(|member| member.uid).collect::<Vec<u32>>() {
            self.staff.update(uid, |member| rules.cover_staff(member));
        }
    }

    /// Covers `players`, read just now, as their rows are.
    pub(crate) fn cover_read(&self, players: &mut [PlayerSummary]) {
        let rules = self.session.realistic();
        if rules.covers() {
            players.iter_mut().for_each(|player| rules.cover_player(player, self.knows(player.uid)));
        }
    }

    /// Covers the row of the person `uid` again, once a value the game holds was put in it. Not before the lists were
    /// covered: until then nobody is known to be the user's own, and the record of the players' development has yet to
    /// have the rows' values.
    pub(crate) fn cover_row(&mut self, entity: Entity, uid: u32) {
        let rules = self.session.realistic();
        if !self.covered || !rules.covers() {
            return;
        }
        match entity {
            Entity::Player => {
                let known = self.knows(uid);
                self.players.update(uid, |player| rules.cover_player(player, known));
            }
            Entity::Staff => {
                self.staff.update(uid, |member| rules.cover_staff(member));
            }
            _ => {}
        }
    }

    /// Shows the players `uids`, who have just changed clubs, as the rules say now: one who has come to a club of the
    /// user's as one of the user's own, one who has left it as the scouts know him.
    pub(crate) fn cover_moved(&mut self, uids: &[u32]) {
        if !self.covered || !self.session.realistic().asks_scouts() {
            return;
        }
        self.own_players = self.read_own_players();
        for &uid in uids {
            self.read_withheld(uid);
            self.cover_row(Entity::Player, uid);
        }
    }

    /// Puts what the rules can keep from the row of the player `uid` into it again, as the game has it.
    fn read_withheld(&mut self, uid: u32) {
        let Some(target) = self.players.get(uid).map(|player| player.target()) else {
            return;
        };
        let rules = self.session.realistic();
        let mut fields = self.session.fields(Entity::Player);
        fields.retain(|field| rules.withholds(Entity::Player, &field.key));
        let Ok(values) = self.session.read_fields(&target, &fields) else {
            return;
        };
        self.players.update(uid, |player| {
            for (field, value) in fields.iter().zip(values) {
                let Some(value) = value else { continue };
                // The rows keep attributes as FM shows them, as in `note_value`.
                let value = if field.key.starts_with("attribute.") { field.scale.shown(value) } else { value };
                player.note_change(&field.key, value);
            }
        });
    }

    /// The players of the clubs the user's managers run: those the clubs' teams list, one on loan there among them,
    /// those of the teams of other clubs they run (a B team is a club of its own to the game, see
    /// `Session::linked_teams`), and those under contract there.
    fn read_own_players(&self) -> HashSet<u32> {
        let clubs = self.human_clubs.iter().filter_map(|&uid| self.clubs.get(uid));
        let teams = clubs.flat_map(|club| {
            let linked = self.session.linked_teams(club, &self.clubs).into_iter();
            let linked = linked.filter_map(|link| self.session.club_team_at(link.club, link.index, &self.players).ok());
            self.session.club_teams(club, &self.players).unwrap_or_default().into_iter().chain(linked)
        });
        let listed = teams.flat_map(|team| team.players).map(|member| member.uid);
        let of_club = |player: &&PlayerSummary| player.club_uid.is_some_and(|club| self.human_clubs.contains(&club));
        listed.chain(self.players.iter().filter(of_club).map(|player| player.uid)).collect()
    }

    /// Whether the player `uid` is one of the user's own, or one the scouts know well.
    pub(crate) fn knows(&self, uid: u32) -> bool {
        self.own_players.contains(&uid)
            || self.players.get(uid).and_then(|player| player.scouted).is_some_and(|view| view.is_well_known())
    }

    /// Whether the user is shown what the ability of the player `uid` is, and was: not a range, nor nothing.
    pub(crate) fn shows_ability(&self, uid: u32) -> bool {
        let rules = self.session.realistic();
        !rules.shows_ranges() && (!rules.asks_scouts() || self.knows(uid))
    }

    /// Refuses to say what becomes of the players `uids`, or of any, where that would tell what the rules hide.
    pub(crate) fn foretells(&self, uids: &[u32]) -> Result<(), Failure> {
        let rules = self.session.realistic();
        if !rules.foretells() {
            let message = "The editor foretells nothing while your realistic career mode hides what it works from.";
            return Err(Failure::new("realistic.noForecast", message));
        }
        if rules.asks_scouts() && uids.iter().any(|&uid| !self.knows(uid)) {
            return Err(Failure::new("realistic.unknown", "Your scouts do not know this player well enough yet."));
        }
        Ok(())
    }

    /// Refuses to start a change of `group` while the user has closed it.
    pub(crate) fn refuse_closed(&self, group: ChangeGroup) -> Result<(), Failure> {
        if self.session.group_lock(group).is_some() { Err(closed(group)) } else { Ok(()) }
    }

    /// Notes the changes in force that the history is about to forget.
    pub(crate) fn note_cleared(&mut self) {
        let mut kept = self.realistic.kept.clone();
        for (group, count) in count_changes(self.log.iter().map(LoggedChange::counted)) {
            *kept.cleared.entry(group).or_default() += count.changes;
        }
        kept.cleared.retain(|_, cleared| *cleared > 0);
        self.realistic.keep_found(kept);
    }

    fn realistic_view(&self) -> RealisticView {
        let kept = &self.realistic.kept;
        let automations = self.automations.kept.list.iter();
        RealisticView {
            rules: kept.rules.clone(),
            kept: self.realistic.is_kept(),
            scouts: self.scouts,
            since: kept.since,
            loosened: kept.loosened,
            last_loosened: kept.last_loosened,
            groups: report(&self.log, &kept.cleared),
            runs: automations.flat_map(|automation| &automation.runs).filter(|run| run.changed > 0).count(),
            held: self.freezes() + self.frozen.development.len(),
        }
    }
}

/// The realistic mode of the career, and what was changed in it. Off the window's thread, as in `watch_lists`.
#[tauri::command(async)]
pub(crate) fn realistic_career(state: State<'_, AppState>) -> Result<RealisticView, Failure> {
    let guard = state.lock()?;
    Ok(guard.as_ref().ok_or_else(not_connected)?.realistic_view())
}

/// Has the editor go by `rules` in this career from now on. What is changed goes by them at once; the lists are covered
/// by them once they are read again, which the window has done next.
#[tauri::command(async)]
pub(crate) fn set_realistic(state: State<'_, AppState>, rules: RealisticRules) -> Result<RealisticView, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    if !connection.realistic.is_kept() {
        return Err(Failure::new("career.none", "This save has no human manager."));
    }
    let mut kept = connection.realistic.kept.clone();
    kept.go_by(rules, Moment { at: now_ms(), day: connection.session.game_date() });
    connection.realistic.keep(kept).map_err(|err| Failure::new("realistic.files", err.to_string()))?;
    connection.go_by_rules();
    state.gate.go_by(&connection.session.realistic());
    Ok(connection.realistic_view())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The commands that change nothing of a career, or ask its rules themselves: they write values one by one, do
    /// several things, or take back what was changed.
    const NOT_GATED: &str = "\
        add_mark allow_editing apply_edits apply_mass_edit apply_package apply_template apply_values attribute_rules \
        automation_news automations backroom batch_traits_team birth_cities boost_team boosts_over bridge_status \
        can_self_update career change_log change_marks clear_history club_accent club_colours club_details \
        club_leagues club_records club_sale_shares club_sponsorships club_squads club_staff clubs_by_uid \
        competition_rules competition_substitutes connect continue_career create_watch_list current_connection \
        delete_automation delete_package delete_template delete_watch_list detect_game development_speeds diagnostics \
        edit_fields export_changes export_clubs export_package export_players export_staff export_template \
        freeze_attributes freeze_fitness freeze_money freeze_national_team freeze_positions freeze_staff_attributes \
        freeze_team freezes frozen_clubs frozen_fitness frozen_players frozen_positions frozen_staff graphics_info \
        homegrown_rules install_update keep_automation keep_package keep_template kept_lists league_prizes \
        limited_competitions list_languages list_nations match_day max_attributes max_staff_attributes \
        nation_development national_squad national_status national_team_action next_match normal_development \
        note_change note_opened open_export order_scenario package_of_changes package_places package_text packages \
        pending_moves performers place_plan plan_arranged_loan plan_arranged_transfer plan_automation plan_backroom \
        plan_club_move plan_club_staff_move plan_club_swap plan_loan_permanent plan_mass_edit plan_moves plan_package \
        plan_recipe plan_release plan_staff_move plan_staff_release plan_template player_details player_eligibility \
        player_future player_names player_progress player_season players_by_uid prospects read_notices read_package \
        read_squad_limits read_template read_values realistic_career recipes redo_change reload remove_bridge \
        remove_mark rename_watch_list restart_app role_fit room_makers run_automation save_changed save_scout_report \
        save_template scenarios scouting_opportunities scouting_overview scouting_similar scouting_suggest \
        search_clubs search_national_teams search_players search_staff season_loan_end set_attribute_rules set_career \
        set_development_speed set_development_target set_favourite set_nation_development_speed set_realistic \
        set_up_bridge show_export squad_lists squad_plan squad_progress stadium_name staff_by_uid staff_details \
        staff_jobs staff_names stop_automations switch_automation tactic_roles team_action template_text templates \
        transfer_competitions transfer_plan transfer_windows turn_on_career typical_attributes undo_batch undo_change \
        undo_changes undo_since_mark unfreeze unfreeze_all watch_list watch_lists watch_news watch_players \
        wonderkids youth_intakes youth_quality";

    /// Every command of the window's is of a group, or open on purpose: a new one that changes something larger than a
    /// value belongs in `group_of`.
    #[test]
    fn every_command_is_of_a_group_or_open_on_purpose() {
        let source = include_str!("lib.rs");
        let list = source.split("generate_handler![").nth(1).and_then(|rest| rest.split(']').next()).expect("the list");
        let commands: Vec<&str> = list
            .split(',')
            .filter_map(|path| path.trim().rsplit("::").next())
            .filter(|name| !name.is_empty())
            .collect();
        assert!(commands.len() > 200, "{} commands", commands.len());
        let open: HashSet<&str> = NOT_GATED.split_whitespace().collect();
        let unsorted: Vec<&&str> =
            commands.iter().filter(|command| open.contains(**command) == group_of(command).is_some()).collect();
        assert!(unsorted.is_empty(), "{unsorted:?}");
        let gone: Vec<&&str> = open.iter().filter(|name| !commands.contains(*name)).collect();
        assert!(gone.is_empty(), "{gone:?}");
    }

    #[test]
    fn a_closed_group_s_commands_are_refused() {
        let gate = Gate::default();
        assert!(gate.refuses("move_player").is_none());
        let rules = |on| RealisticRules {
            on,
            closed: [ChangeGroup::Contracts, ChangeGroup::Personal].into(),
            scouted_only: false,
            ..RealisticRules::default()
        };
        gate.go_by(&rules(true));
        let refused = gate.refuses("move_player").expect("closed");
        assert_eq!(
            (refused.code, refused.params.get("group").map(String::as_str)),
            ("guard.closed", Some("contracts"))
        );
        assert!(gate.refuses("rename_player").is_some());
        assert!(gate.refuses("heal_player").is_none() && gate.refuses("set_tendency").is_none());
        assert!(gate.refuses("undo_change").is_none() && gate.refuses("plan_club_move").is_none());
        gate.go_by(&rules(false));
        assert!(gate.refuses("move_player").is_none());
    }

    #[test]
    fn the_career_keeps_since_when_and_how_often_the_rules_were_loosened() {
        let moment = |at| Moment { at, day: None };
        let on = RealisticRules { on: true, ..RealisticRules::default() };
        let mut career = RealisticCareer::default();
        career.go_by(RealisticRules::default(), moment(1));
        assert_eq!((career.since, career.loosened), (None, 0));
        career.go_by(on.clone(), moment(2));
        // Stricter is no loosening; switching off is, and on again is not.
        let closed = [ChangeGroup::Abilities, ChangeGroup::Clubs].into();
        career.go_by(RealisticRules { closed, ..on.clone() }, moment(3));
        assert_eq!((career.since, career.loosened), (Some(moment(2)), 0));
        career.go_by(RealisticRules { ranges: false, ..on.clone() }, moment(4));
        career.go_by(RealisticRules::default(), moment(5));
        career.go_by(on.clone(), moment(6));
        assert_eq!((career.since, career.loosened, career.last_loosened), (Some(moment(2)), 2, Some(moment(5))));

        // Continued in a save that has been given no rules yet: by the earlier ones. In one that has: by those.
        let mut earlier = career.clone();
        earlier.take_from(RealisticCareer::default());
        assert_eq!(earlier, career);
        let mut new = RealisticCareer { cleared: [(ChangeGroup::Clubs, 2)].into(), ..RealisticCareer::default() };
        new.go_by(RealisticRules { hide_hidden: false, ..on }, moment(9));
        earlier.take_from(new);
        assert!(!earlier.rules.hide_hidden);
        assert_eq!((earlier.since, earlier.loosened), (Some(moment(2)), 2));
        assert_eq!(earlier.cleared.get(&ChangeGroup::Clubs), Some(&2));
    }
}
