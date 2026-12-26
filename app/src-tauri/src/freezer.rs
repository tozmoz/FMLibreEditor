//! Freezing by attribute: a rule for a single value of a player or a member of staff, beside the freezes that hold
//! everything of a kind at once (see `Frozen`), and the list of all that is frozen in the career.
//!
//! A rule holds an attribute, a position rating, or the current or potential ability: at exactly what it is, from
//! getting worse, or within limits, for good or until a day of the game is over. Where he is frozen as a whole too, the
//! rule decides for its value. A value the user writes becomes what an exact rule holds and what one against getting
//! worse starts from; limits stay as they were set, and bring the value back within them. While a boost for the match
//! holds a player's attributes at their best, his rules wait.
//!
//! What a rule holds is remembered with it: a value the game changed while the app was closed goes back once it connects
//! to the save again. A rule whose last day is over stays in the list, ended, until the user takes it away: a save of
//! before that day may be loaded again.

use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;
use std::time::Duration;

use fmlibre_core::{Change, EditError, Entity, Field, FmDate, Scale, lower_is_better};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{AppState, Connection, Failure, FrozenFile, MassFailure, TeamFreeze, not_connected};

/// The rules of one person, by the key of the field each holds.
pub(crate) type Rules = BTreeMap<String, Rule>;

/// How long after what a rule holds rose, or was written by the user, the file remembers it: a day of the game can
/// raise many, one after another.
const REMEMBER_AFTER: Duration = Duration::from_secs(20);

/// The fields a rule can hold besides the attributes, and a player's position ratings.
const ABILITIES: [&str; 2] = ["current_ability", "potential_ability"];

/// What a rule holds a value to.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub(crate) enum Hold {
    /// Stays exactly as it was.
    Exact,
    /// Does not get worse: lower, or higher where lower is better. What he gains is kept from then on.
    Keep,
    /// Stays within limits, as the game shows the value: `least`, `most` or both.
    Limits { least: Option<i64>, most: Option<i64> },
}

/// A rule for one value.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Rule {
    #[serde(flatten)]
    pub(crate) hold: Hold,
    /// What an exact rule holds the value at, and the worst one against getting worse lets it be, as stored.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) at: Option<i64>,
    /// The last day of the game it holds on, as a number like 20340630; none for good.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) until: Option<i64>,
}

/// What a rule makes of a value read.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Look {
    /// It is as the rule has it.
    Right,
    /// It got better: the rule keeps it from here on.
    Better,
    /// It goes back to this value.
    Back(i64),
}

impl Rule {
    /// Whether it still holds on the game's day `today` (a number like 20340630); one whose day cannot be told does.
    pub(crate) fn lasts(&self, today: Option<i64>) -> bool {
        self.until.zip(today).is_none_or(|(until, today)| today <= until)
    }

    /// What it makes of `now`, the value of the field `key` as stored, which the game shows on `scale`.
    fn look(&self, key: &str, scale: Scale, now: i64) -> Look {
        match (self.hold, self.at) {
            (Hold::Exact, Some(at)) if now != at => Look::Back(at),
            (Hold::Keep, Some(at)) if now != at => {
                let worse = if lower_is_better(key) { now > at } else { now < at };
                if worse { Look::Back(at) } else { Look::Better }
            }
            (Hold::Limits { least, most }, _) => {
                let shown = scale.shown(now);
                let limit = least.filter(|&least| shown < least).or(most.filter(|&most| shown > most));
                limit.map_or(Look::Right, |limit| Look::Back(scale.stored(limit)))
            }
            _ => Look::Right,
        }
    }
}

/// Whether the rules of the person `uid` in `people` hold the field `key` on the game's day `today`.
pub(crate) fn holds(people: &BTreeMap<u32, Rules>, uid: u32, key: &str, today: Option<i64>) -> bool {
    people.get(&uid).and_then(|rules| rules.get(key)).is_some_and(|rule| rule.lasts(today))
}

/// What a row of the list of all that is frozen holds.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Held {
    /// Single values, each by its rule.
    Rules,
    /// Every attribute of a player or a member of staff.
    Attributes,
    Fitness,
    Positions,
    /// A club's balance.
    Money,
    /// A player's development pace.
    Development,
}

/// A rule as the window shows it.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RuleRow {
    field: String,
    #[serde(flatten)]
    hold: Hold,
    /// What it holds the value at, as the game shows it; none for limits.
    at: Option<i64>,
    until: Option<FmDate>,
    /// Whether its last day is over.
    ended: bool,
}

/// Something frozen in the career.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct FreezeRow {
    kind: Held,
    entity: Entity,
    uid: u32,
    name: String,
    /// The club he is at; none for a club itself.
    club: Option<String>,
    /// For `rules`: each of them.
    rules: Vec<RuleRow>,
    /// For `money`: the least the balance may be.
    balance: Option<i64>,
    /// For `development`: his pace, in hundredths of a point of current ability a month.
    per_month: Option<u16>,
}

/// Something frozen the window asks to let go of.
#[derive(Debug, Clone, Deserialize)]
pub(crate) struct Unfreeze {
    kind: Held,
    entity: Entity,
    uid: u32,
    /// For `rules`: the fields to let go of; every one when none are named.
    #[serde(default)]
    fields: Vec<String>,
}

/// Whether a rule can hold the field `key` of a person of the kind `entity`.
fn can_hold(entity: Entity, key: &str) -> bool {
    match entity {
        Entity::Player => key.starts_with("attribute.") || key.starts_with("position.") || ABILITIES.contains(&key),
        Entity::Staff => key.starts_with("attribute.") || ABILITIES.contains(&key),
        _ => false,
    }
}

/// The limits a rule is given, as the game shows the value, checked against what each of `fields` can hold.
fn check_limits(fields: &[Field], least: Option<i64>, most: Option<i64>) -> Result<(), Failure> {
    let lowest = fields.iter().map(|field| field.scale.shown(field.min)).max().unwrap_or(0);
    let highest = fields.iter().map(|field| field.scale.shown(field.max)).min().unwrap_or(0);
    let within = |limit: Option<i64>| limit.is_none_or(|limit| (lowest..=highest).contains(&limit));
    let ordered = least.zip(most).is_none_or(|(least, most)| least <= most);
    if (least.is_none() && most.is_none()) || !within(least) || !within(most) || !ordered {
        let failure = Failure::new("freezer.limits", "The limits must be in order, and within what the value can be.");
        return Err(failure.with("min", lowest).with("max", highest));
    }
    Ok(())
}

impl Connection {
    /// The rules of players, or of members of staff.
    fn rules_by(&mut self, entity: Entity) -> &mut BTreeMap<u32, Rules> {
        if entity == Entity::Staff { &mut self.frozen.staff_rules } else { &mut self.frozen.player_rules }
    }

    /// How many values of the player `uid` a rule holds now.
    pub(crate) fn lasting_rules(&self, uid: u32) -> usize {
        let today = self.today();
        let rules = self.frozen.player_rules.get(&uid);
        rules.map_or(0, |rules| rules.values().filter(|rule| rule.lasts(today)).count())
    }

    fn today(&self) -> Option<i64> {
        self.session.game_date().map(FmDate::to_number)
    }

    /// Gives each of the people `uids` the rule `hold` for each of the fields `keys`, until the day `until` is over, or
    /// with no `hold` takes their rules for those fields away. An exact rule, and one against getting worse, hold what
    /// the game has now. Refused at once while the fields may not be written; someone whose values cannot be read is
    /// said, and the others get theirs all the same. The file at `path` remembers it for this save.
    pub(crate) fn set_rules(
        &mut self,
        path: Option<&Path>,
        entity: Entity,
        uids: &[u32],
        keys: &[String],
        hold: Option<Hold>,
        until: Option<FmDate>,
    ) -> Result<TeamFreeze, Failure> {
        let mut changed = 0;
        let mut failed = Vec::new();
        let Some(hold) = hold else {
            for uid in uids {
                changed += usize::from(self.drop_rules(entity, *uid, keys));
            }
            self.remember_rules(path);
            return Ok(TeamFreeze { changed, failed });
        };
        if let Some(key) = keys.iter().find(|key| !can_hold(entity, key)) {
            return Err(EditError::UnknownField { entity, key: (*key).clone() }.into());
        }
        let fields: Vec<Field> =
            keys.iter().map(|key| self.session.field(entity, key)).collect::<Result<_, EditError>>()?;
        for field in &fields {
            if let Some(lock) = self.session.field_lock(field) {
                return Err(EditError::Locked { field: field.key.clone(), lock }.into());
            }
        }
        if let Hold::Limits { least, most } = hold {
            check_limits(&fields, least, most)?;
        }
        let today = self.session.game_date();
        if let (Some(until), Some(today)) = (until, today)
            && until < today
        {
            let failure = Failure::new("freezer.until", "The last day is over already.");
            return Err(failure.with("today", today.to_number()));
        }
        let until = until.map(FmDate::to_number);
        for &uid in uids {
            let values =
                self.target(entity, uid).and_then(|(target, _)| Ok(self.session.read_fields(&target, &fields)?));
            let values = match values {
                Ok(values) => values,
                Err(error) => {
                    let name = self.person_name(entity, uid);
                    failed.push(MassFailure { uid, name, field: "attributes".to_owned(), error });
                    continue;
                }
            };
            let rules = self.rules_by(entity).entry(uid).or_default();
            for (field, now) in fields.iter().zip(values) {
                let at = now.filter(|_| !matches!(hold, Hold::Limits { .. }));
                if at.is_some() || matches!(hold, Hold::Limits { .. }) {
                    rules.insert(field.key.clone(), Rule { hold, at, until });
                }
            }
            if rules.is_empty() {
                self.rules_by(entity).remove(&uid);
            } else {
                changed += 1;
            }
        }
        self.remember_rules(path);
        // A value outside its limits goes within them at once.
        self.hold_rules(path);
        Ok(TeamFreeze { changed, failed })
    }

    /// Takes the rules of the person `uid` for the fields `keys` away, all of them when none are named. Whether he had
    /// any of them.
    fn drop_rules(&mut self, entity: Entity, uid: u32, keys: &[String]) -> bool {
        let people = self.rules_by(entity);
        let Some(rules) = people.get_mut(&uid) else {
            return false;
        };
        let before = rules.len();
        rules.retain(|key, _| !keys.is_empty() && !keys.contains(key));
        let dropped = rules.len() < before;
        if rules.is_empty() {
            people.remove(&uid);
        }
        dropped
    }

    /// Has the file at `path` remember the rules of this save as they are.
    fn remember_rules(&mut self, path: Option<&Path>) {
        self.frozen.rules_moved = None;
        let (players, staff) = (self.frozen.player_rules.clone(), self.frozen.staff_rules.clone());
        self.remember(path, |save| {
            save.player_rules = players;
            save.staff_rules = staff;
        });
    }

    /// Holds every value a rule is for as the rule says, while its days last (see the module's notes). Not while the
    /// game may have loaded another save since the lists were read, and not for a player whose attributes a boost holds.
    /// The writes are not logged, as a freeze's are not.
    pub(crate) fn hold_rules(&mut self, path: Option<&Path>) {
        if self.frozen.player_rules.is_empty() && self.frozen.staff_rules.is_empty() || self.session.save_changed() {
            return;
        }
        let today = self.today();
        let mut written: Vec<(Change, i64)> = Vec::new();
        for entity in [Entity::Player, Entity::Staff] {
            let mut people = std::mem::take(self.rules_by(entity));
            for (&uid, rules) in &mut people {
                if entity == Entity::Player && self.frozen.boosted(uid) {
                    continue;
                }
                if self.hold_person(entity, uid, rules, today, &mut written) {
                    self.frozen.rules_moved.get_or_insert_with(std::time::Instant::now);
                }
            }
            *self.rules_by(entity) = people;
        }
        // The lists show what the rules wrote, and a freeze of all his attributes goes on from it.
        for (change, value) in written {
            self.note_value(&change, value);
        }
        if self.frozen.rules_moved.is_some_and(|moved| moved.elapsed() >= REMEMBER_AFTER) {
            self.remember_rules(path);
        }
    }

    /// Holds the values of the person `uid` as his `rules` say, adding what it wrote to `written`. Whether what one of
    /// them holds rose.
    fn hold_person(
        &self,
        entity: Entity,
        uid: u32,
        rules: &mut Rules,
        today: Option<i64>,
        written: &mut Vec<(Change, i64)>,
    ) -> bool {
        let Ok((target, _)) = self.target(entity, uid) else {
            return false;
        };
        let held = rules.iter().filter(|(_, rule)| rule.lasts(today));
        let fields: Vec<Field> = held.filter_map(|(key, _)| self.session.field(entity, key).ok()).collect();
        if fields.is_empty() {
            return false;
        }
        let Ok(values) = self.session.read_fields(&target, &fields) else {
            return false;
        };
        let mut rose = false;
        for (field, now) in fields.iter().zip(values) {
            let (Some(now), Some(rule)) = (now, rules.get_mut(&field.key)) else {
                continue;
            };
            match rule.look(&field.key, field.scale, now) {
                Look::Right => {}
                Look::Better => {
                    rule.at = Some(now);
                    rose = true;
                }
                Look::Back(value) => {
                    // Only while the game still holds what was read: a day it is working out is left to it.
                    if let Ok(change) = self.session.write_field_if(&target, field, now, value) {
                        written.push((change, value));
                    }
                }
            }
        }
        rose
    }

    /// The user wrote `value` to the field `change` names: an exact rule holds it from now on, and one against getting
    /// worse starts from it.
    pub(crate) fn written_by_user(&mut self, change: &Change, value: i64) {
        if !matches!(change.entity, Entity::Player | Entity::Staff) {
            return;
        }
        let rules = self.rules_by(change.entity).get_mut(&change.uid);
        if let Some(rule) = rules.and_then(|rules| rules.get_mut(&change.field))
            && rule.at.is_some_and(|at| at != value)
        {
            rule.at = Some(value);
            self.frozen.rules_moved.get_or_insert_with(std::time::Instant::now);
        }
    }

    fn person_name(&self, entity: Entity, uid: u32) -> String {
        if entity == Entity::Staff { self.staff_name(uid) } else { self.player_name(uid) }
    }

    /// The rules of the person `uid` as the window shows them, in the order the game's own profile has the values.
    fn rule_rows(&self, entity: Entity, uid: u32) -> Vec<RuleRow> {
        let people = if entity == Entity::Staff { &self.frozen.staff_rules } else { &self.frozen.player_rules };
        let Some(rules) = people.get(&uid) else {
            return Vec::new();
        };
        let today = self.today();
        let fields = self.session.fields(entity).into_iter();
        fields
            .filter_map(|field| {
                let rule = rules.get(&field.key)?;
                Some(RuleRow {
                    hold: rule.hold,
                    at: rule.at.map(|at| field.scale.shown(at)),
                    until: rule.until.and_then(FmDate::from_number),
                    ended: !rule.lasts(today),
                    field: field.key,
                })
            })
            .collect()
    }

    /// Everything frozen in the career: the rules, and what is frozen as a whole; the names given to stadiums, the
    /// squad rules held and the boosts of a match day are not freezes, and are not among them.
    fn freeze_rows(&self) -> Vec<FreezeRow> {
        let frozen = &self.frozen;
        let person = |kind: Held, entity: Entity, uid: u32| {
            let club = if entity == Entity::Staff {
                self.staff.get(uid).and_then(|member| member.club.clone())
            } else {
                self.players.get(uid).and_then(|player| player.club.clone())
            };
            let name = self.person_name(entity, uid);
            FreezeRow { kind, entity, uid, name, club, rules: Vec::new(), balance: None, per_month: None }
        };
        let player = |kind: Held| move |&uid: &u32| person(kind, Entity::Player, uid);
        let mut rows: Vec<FreezeRow> = Vec::new();
        for (entity, people) in [(Entity::Player, &frozen.player_rules), (Entity::Staff, &frozen.staff_rules)] {
            rows.extend(
                people
                    .keys()
                    .map(|&uid| FreezeRow { rules: self.rule_rows(entity, uid), ..person(Held::Rules, entity, uid) }),
            );
        }
        rows.extend(frozen.attributes.keys().map(player(Held::Attributes)));
        rows.extend(frozen.staff.keys().map(|&uid| person(Held::Attributes, Entity::Staff, uid)));
        rows.extend(frozen.fitness.keys().map(player(Held::Fitness)));
        rows.extend(frozen.positions.keys().map(player(Held::Positions)));
        rows.extend(frozen.money.iter().map(|(&uid, &balance)| FreezeRow {
            kind: Held::Money,
            entity: Entity::Club,
            uid,
            name: self.club_name(uid),
            club: None,
            rules: Vec::new(),
            balance: Some(balance),
            per_month: None,
        }));
        rows.extend(frozen.development.iter().map(|(&uid, pace)| FreezeRow {
            per_month: Some(pace.per_month),
            ..person(Held::Development, Entity::Player, uid)
        }));
        rows.sort_by_cached_key(|row| (row.kind, row.name.to_lowercase(), row.uid));
        rows
    }

    /// Lets go of what each of `rows` names, and has the file at `path` remember it. How many were on.
    fn unfreeze(&mut self, path: Option<&Path>, rows: &[Unfreeze]) -> Result<usize, Failure> {
        let mut ended = 0;
        for row in rows {
            let frozen = &mut self.frozen;
            ended += usize::from(match (row.kind, row.entity) {
                (Held::Rules, entity) => self.drop_rules(entity, row.uid, &row.fields),
                (Held::Attributes, Entity::Staff) => frozen.staff.remove(&row.uid).is_some(),
                (Held::Attributes, _) => frozen.attributes.remove(&row.uid).is_some(),
                (Held::Fitness, _) => frozen.fitness.remove(&row.uid).is_some(),
                (Held::Positions, _) => frozen.positions.remove(&row.uid).is_some(),
                (Held::Money, _) => frozen.money.remove(&row.uid).is_some(),
                (Held::Development, _) => frozen.development.contains_key(&row.uid),
            });
        }
        let paced: Vec<u32> = rows.iter().filter(|row| row.kind == Held::Development).map(|row| row.uid).collect();
        if !paced.is_empty() {
            self.speed_up(path, paced, 0)?;
        }
        self.remember_rules(path);
        self.remember(path, |save| {
            for row in rows {
                let held: &mut BTreeSet<u32> = match (row.kind, row.entity) {
                    (Held::Attributes, Entity::Staff) => &mut save.staff,
                    (Held::Attributes, _) => &mut save.players,
                    (Held::Fitness, _) => &mut save.fitness,
                    (Held::Positions, _) => &mut save.positions,
                    (Held::Money, _) => &mut save.clubs,
                    (Held::Rules | Held::Development, _) => continue,
                };
                held.remove(&row.uid);
            }
        });
        Ok(ended)
    }
}

/// The rules the values of the player or member of staff `uid` are held by, one by one (see `Rule`).
#[tauri::command(async)]
pub(crate) fn attribute_rules(state: State<'_, AppState>, entity: Entity, uid: u32) -> Result<Vec<RuleRow>, Failure> {
    let guard = state.lock()?;
    Ok(guard.as_ref().map(|connection| connection.rule_rows(entity, uid)).unwrap_or_default())
}

/// Gives each of the people `uids` a rule for each of the fields `fields`, until the day `until` is over, or with no
/// `hold` takes those rules away (see `Connection::set_rules`).
#[tauri::command(async)]
pub(crate) fn set_attribute_rules(
    state: State<'_, AppState>,
    file: State<'_, FrozenFile>,
    entity: Entity,
    uids: Vec<u32>,
    fields: Vec<String>,
    hold: Option<Hold>,
    until: Option<FmDate>,
) -> Result<TeamFreeze, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    connection.set_rules(file.0.as_deref(), entity, &uids, &fields, hold, until)
}

/// Everything frozen in the career now (see `Connection::freeze_rows`).
#[tauri::command(async)]
pub(crate) fn freezes(state: State<'_, AppState>) -> Result<Vec<FreezeRow>, Failure> {
    let guard = state.lock()?;
    Ok(guard.as_ref().map(Connection::freeze_rows).unwrap_or_default())
}

/// Lets go of what each of `rows` names (see `freezes`). How many of them were on.
#[tauri::command(async)]
pub(crate) fn unfreeze(
    state: State<'_, AppState>,
    file: State<'_, FrozenFile>,
    rows: Vec<Unfreeze>,
) -> Result<usize, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    connection.unfreeze(file.0.as_deref(), &rows)
}

#[cfg(test)]
mod tests {
    use super::*;

    const PACE: &str = "attribute.pace";

    fn rule(hold: Hold, at: Option<i64>) -> Rule {
        Rule { hold, at, until: None }
    }

    #[test]
    fn an_exact_rule_takes_every_change_back() {
        let exact = rule(Hold::Exact, Some(75));
        assert_eq!(exact.look(PACE, Scale::Attribute, 75), Look::Right);
        // Also one the game shows as the same value.
        assert_eq!(exact.look(PACE, Scale::Attribute, 74), Look::Back(75));
        assert_eq!(exact.look(PACE, Scale::Attribute, 80), Look::Back(75));
    }

    #[test]
    fn a_rule_against_getting_worse_keeps_what_he_gains() {
        let keep = rule(Hold::Keep, Some(75));
        assert_eq!(keep.look(PACE, Scale::Attribute, 70), Look::Back(75));
        assert_eq!(keep.look(PACE, Scale::Attribute, 78), Look::Better);
        // Injury proneness is worse higher.
        let injury = "attribute.injury_proneness";
        assert_eq!(keep.look(injury, Scale::Attribute, 80), Look::Back(75));
        assert_eq!(keep.look(injury, Scale::Attribute, 70), Look::Better);
    }

    #[test]
    fn limits_hold_the_value_the_game_shows() {
        let limits = |least, most| rule(Hold::Limits { least, most }, None);
        // 73 is shown as 15, 72 as 14.
        assert_eq!(limits(Some(15), None).look(PACE, Scale::Attribute, 73), Look::Right);
        assert_eq!(limits(Some(15), None).look(PACE, Scale::Attribute, 72), Look::Back(75));
        assert_eq!(limits(None, Some(12)).look(PACE, Scale::Attribute, 65), Look::Back(60));
        assert_eq!(limits(None, Some(12)).look(PACE, Scale::Attribute, 5), Look::Right);
        let both = limits(Some(140), Some(160));
        let ability = "current_ability";
        assert_eq!(both.look(ability, Scale::Plain, 139), Look::Back(140));
        assert_eq!(both.look(ability, Scale::Plain, 150), Look::Right);
        assert_eq!(both.look(ability, Scale::Plain, 161), Look::Back(160));
    }

    #[test]
    fn a_rule_lasts_to_the_end_of_its_last_day() {
        let until = Rule { until: Some(20_340_630), ..rule(Hold::Keep, Some(75)) };
        assert!(until.lasts(Some(20_340_630)));
        assert!(!until.lasts(Some(20_340_701)));
        // A day that cannot be told lets go of nothing.
        assert!(until.lasts(None));
        assert!(rule(Hold::Exact, Some(75)).lasts(Some(20_990_101)));
        let people = BTreeMap::from([(7, Rules::from([(PACE.to_owned(), until)]))]);
        assert!(holds(&people, 7, PACE, Some(20_340_101)));
        assert!(!holds(&people, 7, PACE, Some(20_350_101)));
        assert!(!holds(&people, 7, "attribute.finishing", Some(20_340_101)));
        assert!(!holds(&people, 8, PACE, Some(20_340_101)));
    }

    #[test]
    fn rules_are_written_and_read_back() {
        let rules = [
            Rule { hold: Hold::Keep, at: Some(75), until: Some(20_340_630) },
            Rule { hold: Hold::Exact, at: Some(60), until: None },
            Rule { hold: Hold::Limits { least: Some(12), most: None }, at: None, until: None },
        ];
        for rule in rules {
            let written = serde_json::to_string(&rule).expect("written");
            assert_eq!(serde_json::from_str::<Rule>(&written).expect("read back"), rule, "{written}");
        }
        // What the window asks for.
        let asked: Hold = serde_json::from_str(r#"{ "kind": "limits", "least": 12, "most": null }"#).expect("asked");
        assert_eq!(asked, Hold::Limits { least: Some(12), most: None });
        assert_eq!(serde_json::from_str::<Hold>(r#"{ "kind": "keep" }"#).expect("asked"), Hold::Keep);
    }

    #[test]
    fn a_rule_holds_attributes_abilities_and_positions() {
        assert!(can_hold(Entity::Player, PACE) && can_hold(Entity::Player, "position.dm"));
        assert!(can_hold(Entity::Player, "current_ability") && can_hold(Entity::Staff, "potential_ability"));
        assert!(can_hold(Entity::Staff, "attribute.tactical") && !can_hold(Entity::Staff, "position.dm"));
        assert!(!can_hold(Entity::Player, "contract.wage") && !can_hold(Entity::Club, "attribute.pace"));
    }
}
