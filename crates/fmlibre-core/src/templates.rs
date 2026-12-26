//! Templates: named sets of changes to a player, a member of staff or a club, worked out as one plan from the values the
//! game holds now and written as one batch. The app keeps the user's own and shares them as JSON; the recipes it comes
//! with are templates too (see `recipes.rs`).
//!
//! A template says what kind of thing it is for, whom among them (`only`), what it does step by step, and whether a
//! value that is better already stays (`keepBetter`):
//!
//! ```json
//! {
//!   "name": "Youth plan",
//!   "entity": "player",
//!   "only": [{ "field": "age", "atMost": 21 }],
//!   "keepBetter": true,
//!   "steps": [
//!     { "field": "potential_ability", "add": 15 },
//!     { "field": "personality.professionalism", "atLeast": 15 },
//!     { "field": "attribute.injury_proneness", "atMost": 6 },
//!     { "group": "technical", "for": "outfield", "atLeastByAge": [[16, 11], [21, 14]] },
//!     { "do": "heal" }
//!   ]
//! }
//! ```
//!
//! Values are written as the game shows them: an attribute from 1 to 20, money in pounds, a day as 20340630. A step
//! names a field the editor writes (see [`crate::edit`]) or a whole group of attributes; a later step for a field takes
//! the place of an earlier one. Two steps change the game's own lists and have a plan of their own, healing
//! ([`ListStep::Heal`]) and keeping a player from retiring ([`ListStep::KeepPlaying`]).
//!
//! A plan says which values change, which stay because they are as good already, which are left alone and why, and
//! which of the steps on the game's lists have nothing to do.

use std::collections::BTreeMap;
use std::fmt;

use serde::{Deserialize, Serialize};

use crate::clubs::ClubSummary;
use crate::coded::Coded;
use crate::date::FmDate;
use crate::details::ATTRIBUTE_GROUPS;
use crate::edit::{EditError, Entity, Field, Kind, Scale, Target, lower_is_better};
use crate::health::Lock;
use crate::mass::{ONE_AT_A_TIME, Operation, Planned, Skipped, Verdict};
use crate::medical::HealPlan;
use crate::players::{PLAYABLE_RATING, PlayerSummary};
use crate::retirement::{Planned as Retirements, RetirementPlan};
use crate::session::Session;
use crate::staff::{STAFF_ATTRIBUTE_GROUPS, StaffSummary};
use crate::transfer::MoveError;

/// The most steps and conditions a template holds.
pub const MOST_STEPS: usize = 200;
pub const MOST_CONDITIONS: usize = 10;

/// The condition on someone's age, which is no field.
const AGE: &str = "age";

/// The key a shared template starts with, and the version of the format it says.
const MARK: &str = "fmlibreTemplate";
const FORMAT: u32 = 1;

/// A named set of changes to one kind of thing.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", from = "TemplateFile")]
pub struct Template {
    pub name: String,
    pub entity: Entity,
    /// Whom it is for: those who meet every one of these; everyone, without one.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub only: Vec<Condition>,
    /// Leaves a value alone where a step would make it worse.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub keep_better: bool,
    pub steps: Vec<Step>,
}

/// A template as a file has it: those the app kept before templates had steps held stored values of fields.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct TemplateFile {
    #[serde(default)]
    name: String,
    entity: Entity,
    #[serde(default)]
    only: Vec<Condition>,
    #[serde(default)]
    keep_better: bool,
    #[serde(default)]
    steps: Vec<Step>,
    #[serde(default)]
    values: Vec<StoredValue>,
}

#[derive(Deserialize)]
struct StoredValue {
    field: String,
    value: i64,
}

impl From<TemplateFile> for Template {
    fn from(file: TemplateFile) -> Self {
        let mut steps = file.steps;
        steps.extend(file.values.into_iter().map(|held| Step::field(&held.field, Change::Stored(held.value))));
        Self { name: file.name, entity: file.entity, only: file.only, keep_better: file.keep_better, steps }
    }
}

/// A value someone must have for a template to be for him, as the game shows it: one of the two ends at least.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Condition {
    /// `age`, or the key of a field.
    pub field: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub at_least: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub at_most: Option<i64>,
}

impl Condition {
    fn met(&self, value: i64) -> bool {
        self.at_least.is_none_or(|least| value >= least) && self.at_most.is_none_or(|most| value <= most)
    }
}

/// One thing a template does.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Step {
    /// Changes one field, or every attribute of a group, for those it is for.
    Fields {
        #[serde(flatten)]
        fields: Fields,
        #[serde(default, rename = "for", skip_serializing_if = "Who::is_anyone")]
        who: Who,
        #[serde(flatten)]
        change: Change,
    },
    /// Changes one of the game's own lists.
    List {
        #[serde(rename = "do")]
        list: ListStep,
    },
}

impl Step {
    pub fn field(key: &str, change: Change) -> Self {
        Step::Fields { fields: Fields::Field(key.to_owned()), who: Who::Anyone, change }
    }

    pub fn group(name: &str, who: Who, change: Change) -> Self {
        Step::Fields { fields: Fields::Group(name.to_owned()), who, change }
    }
}

/// The steps that change the game's own lists; both are a player's.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ListStep {
    /// Heals every current injury, as Heal does.
    Heal,
    /// Takes the retirement the game plans for him out of its plans, and gives him the trait "Will play football as
    /// long as possible" in place of "Will retire at top", as Prevent retirement does.
    KeepPlaying,
}

/// The fields a step changes.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Fields {
    /// The field with this key, such as `potential_ability` or `attribute.stamina`.
    Field(String),
    /// Every attribute of this group, such as `technical` (see [`ATTRIBUTE_GROUPS`] and [`STAFF_ATTRIBUTE_GROUPS`]).
    Group(String),
}

/// The players a step is for.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Who {
    #[default]
    Anyone,
    /// Those the game plays in goal: rated [`PLAYABLE_RATING`] or more there.
    Goalkeepers,
    /// Everyone else.
    Outfield,
}

impl Who {
    fn is_anyone(&self) -> bool {
        *self == Who::Anyone
    }

    fn includes(self, facts: &Facts) -> bool {
        match self {
            Who::Anyone => true,
            Who::Goalkeepers => facts.goalkeeper,
            Who::Outfield => !facts.goalkeeper,
        }
    }
}

/// What a step does to a value, written as the game shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Change {
    /// Makes it this.
    Set(i64),
    /// Makes it this, as the game stores it: a value kept from a change, on the finer scale of an attribute.
    Stored(i64),
    /// Adds this, which may be negative.
    Add(i64),
    /// Multiplies it by this many hundredths.
    Percent(i64),
    /// Raises it to this, and leaves a higher one as it is.
    AtLeast(i64),
    /// Lowers it to this, and leaves a lower one as it is.
    AtMost(i64),
    /// Raises it to what his age asks for: the value beside the first age in the list that he is not older than, and
    /// the last one's for anyone older.
    AtLeastByAge(Vec<(u16, i64)>),
    /// Moves a date by this many years.
    AddYears(i64),
    /// A date made to run until this many years after the game's date at least, by whole years (see
    /// [`Operation::AtLeastByYears`]).
    YearsAhead(i64),
}

impl Change {
    /// The operation the change is for `field` and the one `facts` describe, with its value as the field stores it.
    fn operation(&self, field: &Field, facts: &Facts) -> Result<Operation, EditError> {
        let unsupported = |reason| EditError::Unsupported { field: field.key.clone(), reason };
        let stored = |shown: i64| field.scale.stored(shown);
        Ok(match *self {
            Change::Set(shown) => Operation::Set { value: stored(shown) },
            Change::Stored(value) => Operation::Set { value },
            Change::Add(shown) => Operation::Add { amount: stored(shown) },
            Change::Percent(percent) => Operation::Scale { percent },
            Change::AtLeast(shown) => Operation::AtLeast { value: stored(shown) },
            Change::AtMost(shown) => Operation::AtMost { value: stored(shown) },
            Change::AtLeastByAge(ref by_age) => {
                let age = facts.age.ok_or_else(|| unsupported("the player's age is not known"))?;
                let shown =
                    by_age.iter().find(|&&(oldest, _)| age <= oldest).or(by_age.last()).map(|&(_, value)| value);
                let shown = shown.ok_or_else(|| unsupported("the template has no value for his age"))?;
                Operation::AtLeast { value: stored(shown) }
            }
            Change::AddYears(years) => Operation::AddYears { years },
            Change::YearsAhead(years) => {
                let day = facts.today.and_then(|today| today.plus_years(years));
                let day = day.ok_or_else(|| unsupported("the in-game date is not known"))?;
                Operation::AtLeastByYears { value: day.to_number() }
            }
        })
    }
}

/// The player, member of staff or club a template is applied to, as the lists have it.
#[derive(Debug, Clone, Copy)]
pub enum Subject<'a> {
    Player(&'a PlayerSummary),
    Staff(&'a StaffSummary),
    Club(&'a ClubSummary),
}

impl Subject<'_> {
    fn target(&self) -> Target {
        match self {
            Subject::Player(player) => player.target(),
            Subject::Staff(member) => member.target(),
            Subject::Club(club) => club.target(),
        }
    }

    fn name(&self) -> &str {
        match self {
            Subject::Player(player) => &player.name,
            Subject::Staff(member) => &member.name,
            Subject::Club(club) => &club.name,
        }
    }

    fn facts(&self, today: Option<FmDate>) -> Facts {
        match self {
            Subject::Player(player) => {
                let goalkeeper = player.position_ratings[0] >= PLAYABLE_RATING;
                Facts { age: player.age, goalkeeper, today }
            }
            Subject::Staff(member) => Facts { age: member.age, goalkeeper: false, today },
            Subject::Club(_) => Facts { today, ..Facts::default() },
        }
    }
}

/// What a template's steps go by: who the player is, and the game's date.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub(crate) struct Facts {
    pub age: Option<u16>,
    pub goalkeeper: bool,
    pub today: Option<FmDate>,
}

/// The attributes of the group `name` of `entity`, by their fields' keys; none where it has no such group.
fn group_keys(entity: Entity, name: &str) -> Vec<String> {
    let groups = match entity {
        Entity::Player => ATTRIBUTE_GROUPS,
        Entity::Staff => STAFF_ATTRIBUTE_GROUPS,
        _ => &[],
    };
    let keys = groups.iter().filter(|(group, _)| *group == name).flat_map(|(_, keys)| keys.iter());
    keys.map(|key| format!("attribute.{key}")).collect()
}

/// A template looked up among the fields of this game's layout, to be worked out for one after another.
#[derive(Debug)]
pub struct Ready<'a> {
    template: &'a Template,
    today: Option<FmDate>,
    /// The fields the steps change and the conditions look at, each once.
    fields: Vec<Field>,
    steps: Vec<ReadyStep<'a>>,
    /// The conditions, with the field each looks at; none for his age.
    only: Vec<(&'a Condition, Option<usize>)>,
    /// The values the steps name that the editor writes nobody's of: the layout has no such field, or its own check
    /// did not pass.
    closed: Vec<(String, EditError)>,
    /// What keeps the editor from writing the game's own lists, where a step does.
    lists: Option<Lock>,
    /// The retirements the game has planned, read once, where a step takes players out of them.
    retirements: Option<Retirements>,
}

/// A step on fields, by their places in [`Ready::fields`].
#[derive(Debug)]
struct ReadyStep<'a> {
    places: Vec<usize>,
    who: Who,
    change: &'a Change,
}

impl<'a> Ready<'a> {
    /// `template` among `table`, the fields of its kind of thing; `lock` says what keeps a field from being written.
    pub(crate) fn new(
        template: &'a Template,
        table: &[Field],
        today: Option<FmDate>,
        lock: impl Fn(&Field) -> Option<Lock>,
    ) -> Result<Self, TemplateError> {
        let mut ready = Self {
            template,
            today,
            fields: Vec::new(),
            steps: Vec::new(),
            only: Vec::new(),
            closed: Vec::new(),
            lists: None,
            retirements: None,
        };
        for step in &template.steps {
            let Step::Fields { fields, who, change } = step else { continue };
            let keys = match fields {
                Fields::Field(key) => vec![key.clone()],
                // A group's attribute this layout does not place is not one of the game's here.
                Fields::Group(name) => {
                    let known = |key: &String| table.iter().any(|field| field.key == *key);
                    group_keys(template.entity, name).into_iter().filter(known).collect()
                }
            };
            let mut places = Vec::with_capacity(keys.len());
            for key in keys {
                if ready.closed.iter().any(|(closed, _)| *closed == key) {
                    continue;
                }
                let Some(place) = ready.place(table, &key) else {
                    ready.closed.push((key.clone(), EditError::UnknownField { entity: template.entity, key }));
                    continue;
                };
                match lock(&ready.fields[place]) {
                    // What keeps the editor from writing anything refuses the template; a check of one part of the
                    // game that did not pass only leaves that part's fields alone.
                    Some(lock @ (Lock::UnknownBuild | Lock::SaveChanged)) => return Err(TemplateError::Locked(lock)),
                    Some(lock) => ready.closed.push((key.clone(), EditError::Locked { field: key, lock })),
                    None => places.push(place),
                }
            }
            ready.steps.push(ReadyStep { places, who: *who, change });
        }
        for condition in &template.only {
            let place = match condition.field.as_str() {
                AGE => None,
                key => Some(ready.place(table, key).ok_or_else(|| {
                    TemplateError::Edit(EditError::UnknownField { entity: template.entity, key: key.to_owned() })
                })?),
            };
            ready.only.push((condition, place));
        }
        Ok(ready)
    }

    /// The place of the field `key` among those looked at, taken from `table` the first time it is asked for.
    fn place(&mut self, table: &[Field], key: &str) -> Option<usize> {
        if let Some(place) = self.fields.iter().position(|field| field.key == key) {
            return Some(place);
        }
        self.fields.push(table.iter().find(|field| field.key == key)?.clone());
        Some(self.fields.len() - 1)
    }

    /// The operations the steps come to for the one `facts` describe, field by field.
    #[cfg(test)]
    pub(crate) fn operations(&self, facts: &Facts) -> Vec<(&Field, Result<Operation, EditError>)> {
        self.placed_operations(facts).into_iter().map(|(place, operation)| (&self.fields[place], operation)).collect()
    }

    /// The fields the steps name that the editor writes nobody's of, and why.
    #[cfg(test)]
    pub(crate) fn closed(&self) -> &[(String, EditError)] {
        &self.closed
    }

    /// The operations the steps come to for the one `facts` describe, by the fields' places: one for each field, or why
    /// there is none, a later step for a field taking the place of an earlier one.
    fn placed_operations(&self, facts: &Facts) -> Vec<(usize, Result<Operation, EditError>)> {
        let mut operations: Vec<(usize, Result<Operation, EditError>)> = Vec::new();
        for step in self.steps.iter().filter(|step| step.who.includes(facts)) {
            for &place in &step.places {
                let field = &self.fields[place];
                let operation = step.change.operation(field, facts);
                operations.retain(|(earlier, _)| *earlier != place);
                operations.push((place, operation.and_then(|operation| operation.fits(field).map(|()| operation))));
            }
        }
        operations
    }

    /// The conditions someone does not meet: his age is known without a look at the game, and `values`, those of the
    /// fields, are asked for only if he meets it.
    fn unmet(&self, facts: &Facts, values: Option<&[Option<i64>]>) -> Vec<Unmet> {
        let shown = |place: &Option<usize>| match place {
            None => facts.age.map(i64::from),
            Some(place) => values?.get(*place).copied().flatten().map(|stored| self.fields[*place].scale.shown(stored)),
        };
        let asked = self.only.iter().filter(|(_, place)| place.is_none() || values.is_some());
        asked
            .map(|(condition, place)| (condition, shown(place)))
            .filter(|(condition, value)| !value.is_some_and(|value| condition.met(value)))
            .map(|(condition, value)| Unmet { condition: (*condition).clone(), value })
            .collect()
    }

    /// Whether the template may be for `subject`, by what is known of him without a look at the game: his age.
    pub fn may_be_for(&self, subject: &Subject<'_>) -> bool {
        self.unmet(&subject.facts(self.today), None).is_empty()
    }

    /// Whether the template has the step `wanted`.
    fn has(&self, wanted: ListStep) -> bool {
        self.template.steps.iter().any(|step| matches!(step, Step::List { list } if *list == wanted))
    }
}

/// Whether `new` is a worse value of the field `key` than `old`: lower, or higher where lower is better; never where
/// neither way is better (a date, a wage, a trait).
fn worse(field: &Field, old: i64, new: i64) -> bool {
    const RATED: [&str; 6] =
        ["attribute.", "personality.", "position.", "reputation.", "facilities.", "international."];
    const RATED_ALONE: [&str; 9] = [
        "current_ability",
        "potential_ability",
        "condition",
        "match_sharpness",
        "morale",
        "youth_rating",
        "finance.balance",
        "finance.transfer_budget",
        "finance.total_wage_budget",
    ];
    let key = field.key.as_str();
    if lower_is_better(key) || matches!(key, "personality.controversy" | "jadedness") {
        return new > old;
    }
    let rated = RATED.iter().any(|group| key.starts_with(group)) || RATED_ALONE.contains(&key);
    rated && field.kind != Kind::Date && new < old
}

/// A value a template leaves as it is because it is as good already, or better.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Kept {
    pub field: String,
    /// As stored.
    pub value: i64,
}

/// A step on the game's lists that a template leaves out, and why: the reason in English, and its code with the values
/// it names, so the app can say it in another language.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LeftOut {
    pub step: ListStep,
    pub reason: String,
    pub code: &'static str,
    pub params: BTreeMap<&'static str, String>,
}

/// A condition someone does not meet, and his value, as the game shows it; none where he has none.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Unmet {
    #[serde(flatten)]
    pub condition: Condition,
    pub value: Option<i64>,
}

/// A template worked out for one player, member of staff or club from the values the game holds now, ready to be
/// written.
#[derive(Debug, Clone)]
pub struct TemplatePlan {
    pub entity: Entity,
    pub uid: u32,
    pub name: String,
    /// The conditions he does not meet: with one of them nothing is planned.
    pub unmet: Vec<Unmet>,
    /// The values that change.
    pub planned: Vec<Planned>,
    /// The values that stay, as good already as the template would make them.
    pub kept: Vec<Kept>,
    /// The values left alone, and why.
    pub skipped: Vec<Skipped>,
    /// Healing his injuries, where he has any.
    pub heal: Option<HealPlan>,
    /// Keeping him from retiring, where there is something to write for it.
    pub retirement: Option<RetirementPlan>,
    /// The steps on the game's lists that have nothing to do, or cannot run.
    pub left: Vec<LeftOut>,
}

impl TemplatePlan {
    /// How many writes applying the plan logs: one for each value, and one for each step on the game's lists.
    pub fn changes(&self) -> usize {
        self.planned.len() + usize::from(self.heal.is_some()) + usize::from(self.retirement.is_some())
    }
}

/// A template worked out for many at once.
#[derive(Debug, Default)]
pub struct MassPlan {
    /// How many of them it is for: those who meet its conditions.
    pub matching: usize,
    pub planned: Vec<Planned>,
    pub skipped: Vec<Skipped>,
    /// How many of them have nothing to change.
    pub unchanged: usize,
    /// Whom it heals, and of how many injuries.
    pub heals: Vec<(u32, String, usize)>,
    /// Whom it keeps from retiring, and the day the game planned, where it had planned one.
    pub keeps_playing: Vec<(u32, String, Option<FmDate>)>,
}

#[derive(Debug)]
pub enum TemplateError {
    /// There is no recipe with this key.
    NoRecipe {
        key: String,
    },
    /// A template of one kind of thing asked for another.
    WrongEntity {
        entity: Entity,
    },
    /// The editor writes nothing to this game now (see [`Lock`]).
    Locked(Lock),
    Edit(EditError),
    /// What was given is no template.
    NotOne,
    /// Its step with this number, from 1, does not read, or does something its field does not take.
    Step {
        number: usize,
    },
    /// Its condition on this field has no limit, or limits that are not in order.
    Condition {
        field: String,
    },
    /// It has no step.
    NoSteps,
    /// It has more steps or conditions than a template holds.
    TooLong,
}

impl fmt::Display for TemplateError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            TemplateError::NoRecipe { key } => write!(f, "there is no recipe {key}"),
            TemplateError::WrongEntity { entity } => write!(f, "the template is not for a {entity}"),
            TemplateError::Locked(lock) => write!(f, "{lock}"),
            TemplateError::Edit(err) => write!(f, "{err}"),
            TemplateError::NotOne => f.write_str("this is not a template of FMLibreEditor"),
            TemplateError::Step { number } => write!(f, "change {number} of the template cannot be read"),
            TemplateError::Condition { field } => {
                write!(f, "the condition on {field} needs a least or a most value, the least first")
            }
            TemplateError::NoSteps => f.write_str("choose at least one value to change"),
            TemplateError::TooLong => {
                write!(f, "a template holds up to {MOST_STEPS} changes and {MOST_CONDITIONS} conditions")
            }
        }
    }
}

impl std::error::Error for TemplateError {}

impl Coded for TemplateError {
    fn code(&self) -> &'static str {
        match self {
            TemplateError::NoRecipe { .. } => "recipe.unknown",
            TemplateError::WrongEntity { .. } => "recipe.wrongEntity",
            TemplateError::Locked(lock) => lock.code(),
            TemplateError::Edit(err) => err.code(),
            TemplateError::NotOne => "template.notOne",
            TemplateError::Step { .. } => "template.step",
            TemplateError::Condition { .. } => "template.condition",
            TemplateError::NoSteps => "mass.noOperations",
            TemplateError::TooLong => "template.tooLong",
        }
    }

    fn params(&self) -> Vec<(&'static str, String)> {
        match self {
            TemplateError::NoRecipe { key } => vec![("recipe", key.clone())],
            TemplateError::WrongEntity { entity } => vec![("entity", entity.to_string())],
            TemplateError::Locked(lock) => lock.params(),
            TemplateError::Edit(err) => err.params(),
            TemplateError::Step { number } => vec![("number", number.to_string())],
            TemplateError::Condition { field } => vec![("field", field.clone())],
            TemplateError::TooLong => {
                vec![("steps", MOST_STEPS.to_string()), ("conditions", MOST_CONDITIONS.to_string())]
            }
            TemplateError::NotOne | TemplateError::NoSteps => Vec::new(),
        }
    }
}

impl From<EditError> for TemplateError {
    fn from(err: EditError) -> Self {
        TemplateError::Edit(err)
    }
}

impl Template {
    /// Whether it can be used: it has steps, each does something its field takes, and its conditions name fields among
    /// `table`, those of its kind of thing.
    pub fn check(&self, table: &[Field]) -> Result<(), TemplateError> {
        if !matches!(self.entity, Entity::Player | Entity::Staff | Entity::Club) {
            return Err(TemplateError::WrongEntity { entity: self.entity });
        }
        if self.steps.is_empty() {
            return Err(TemplateError::NoSteps);
        }
        if self.steps.len() > MOST_STEPS || self.only.len() > MOST_CONDITIONS {
            return Err(TemplateError::TooLong);
        }
        let named = |key: &str| {
            let found = table.iter().find(|field| field.key == key);
            found.ok_or_else(|| EditError::UnknownField { entity: self.entity, key: key.to_owned() })
        };
        for condition in &self.only {
            let wrong = || TemplateError::Condition { field: condition.field.clone() };
            if condition.field == AGE {
                // Clubs have none.
                if self.entity == Entity::Club {
                    return Err(wrong());
                }
            } else {
                named(&condition.field)?;
            }
            match (condition.at_least, condition.at_most) {
                (None, None) => return Err(wrong()),
                (Some(least), Some(most)) if least > most => return Err(wrong()),
                _ => {}
            }
        }
        // Someone of any age, on any day: what a step comes to is only looked at for whether its field takes it.
        let facts = Facts { age: Some(20), goalkeeper: false, today: FmDate::from_number(20270101) };
        for (step, number) in self.steps.iter().zip(1..) {
            let wrong = || TemplateError::Step { number };
            match step {
                Step::List { .. } if self.entity != Entity::Player => return Err(wrong()),
                Step::List { .. } => {}
                Step::Fields { fields, change, .. } => {
                    let fields = match fields {
                        Fields::Field(key) => vec![named(key)?],
                        Fields::Group(name) => {
                            let keys = group_keys(self.entity, name);
                            table.iter().filter(|field| keys.contains(&field.key)).collect()
                        }
                    };
                    if fields.is_empty() || matches!(change, Change::AtLeastByAge(by_age) if by_age.is_empty()) {
                        return Err(wrong());
                    }
                    for field in fields {
                        change.operation(field, &facts)?.fits(field)?;
                    }
                }
            }
        }
        Ok(())
    }

    /// The text to share it as.
    pub fn to_text(&self) -> String {
        let mut text = serde_json::json!({ MARK: FORMAT });
        if let (Some(whole), Ok(serde_json::Value::Object(own))) = (text.as_object_mut(), serde_json::to_value(self)) {
            whole.extend(own);
        }
        serde_json::to_string_pretty(&text).unwrap_or_default()
    }

    /// The template in `text`, as [`Template::to_text`] writes one. Says which step does not read.
    pub fn from_text(text: &str) -> Result<Self, TemplateError> {
        let value: serde_json::Value =
            serde_json::from_str(text.trim_start_matches('\u{feff}').trim()).map_err(|_| TemplateError::NotOne)?;
        if value.get(MARK).is_none() {
            return Err(TemplateError::NotOne);
        }
        let steps = value.get("steps").and_then(|steps| steps.as_array()).ok_or(TemplateError::NoSteps)?;
        if steps.len() > MOST_STEPS {
            return Err(TemplateError::TooLong);
        }
        for (step, number) in steps.iter().zip(1..) {
            if !says_one_thing(step) || Step::deserialize(step).is_err() {
                return Err(TemplateError::Step { number });
            }
        }
        serde_json::from_value(value).map_err(|_| TemplateError::NotOne)
    }
}

/// Whether `step`, one of a file, says one thing: what it changes and one change, or one of the steps on the game's
/// lists, and nothing the editor does not know. Reading it would pass over the rest without a word.
fn says_one_thing(step: &serde_json::Value) -> bool {
    const WHAT: [&str; 3] = ["field", "group", "for"];
    const CHANGES: [&str; 9] =
        ["set", "stored", "add", "percent", "atLeast", "atMost", "atLeastByAge", "addYears", "yearsAhead"];
    let Some(step) = step.as_object() else { return false };
    let named = |names: &[&str]| step.keys().filter(|key| names.contains(&key.as_str())).count();
    if step.contains_key("do") {
        return step.len() == 1;
    }
    named(&CHANGES) == 1 && named(&WHAT) + 1 == step.len() && named(&WHAT[..2]) == 1
}

/// What a step's operation comes to for one value (see [`settle`]).
enum Settled {
    Change { old: i64, new: i64 },
    Kept(i64),
    Skip(EditError),
}

/// What `operation` makes of `value`, read from `field`, for a template: as a mass edit judges it, but a value the game
/// already shows as the template would have it stays, and with `keep_better` one it would make worse. An attribute is
/// stored on a finer scale than the 1 to 20 the game shows, so one stored as 98 is a 20 already, and is not written to
/// 100.
fn settle(field: &Field, operation: Operation, value: Option<i64>, keep_better: bool) -> Settled {
    match operation.judge(field, value) {
        Verdict::Change { old, new }
            if (field.scale != Scale::Plain && field.scale.shown(old) == field.scale.shown(new))
                || (keep_better && worse(field, old, new)) =>
        {
            Settled::Kept(old)
        }
        Verdict::Change { old, new } => Settled::Change { old, new },
        Verdict::Same { value } => Settled::Kept(value),
        Verdict::Skip(err) => Settled::Skip(err),
    }
}

impl Session {
    /// `template` looked up among this game's fields. Refused while the editor writes nothing to this game: a build it
    /// does not know, or a save loaded since it read the lists.
    pub fn ready_template<'a>(&self, template: &'a Template) -> Result<Ready<'a>, TemplateError> {
        let table = self.fields(template.entity);
        let mut ready = Ready::new(template, &table, self.game_date(), |field| self.field_lock(field))?;
        // The game's own lists ask more of the game's checks than a field does.
        ready.lists = self.structure_lock();
        if ready.lists.is_none() && ready.has(ListStep::KeepPlaying) {
            ready.retirements = self.planned().ok().flatten();
        }
        Ok(ready)
    }

    /// Works out a template for `subject` from the values the game holds now. Nothing is written.
    ///
    /// Nothing is planned for someone who does not meet its conditions. A field whose own check did not pass is left
    /// alone and said, like one whose record is missing, and the rest is still planned.
    pub fn plan_template(&self, ready: &Ready<'_>, subject: Subject<'_>) -> Result<TemplatePlan, TemplateError> {
        let target = subject.target();
        let entity = ready.template.entity;
        if target.entity != entity {
            return Err(TemplateError::WrongEntity { entity: target.entity });
        }
        let facts = subject.facts(ready.today);
        let mut plan = TemplatePlan {
            entity,
            uid: target.uid,
            name: subject.name().to_owned(),
            unmet: ready.unmet(&facts, None),
            planned: Vec::new(),
            kept: Vec::new(),
            skipped: Vec::new(),
            heal: None,
            retirement: None,
            left: Vec::new(),
        };
        if !plan.unmet.is_empty() {
            return Ok(plan);
        }
        let values = self.read_fields(&target, &ready.fields)?;
        plan.unmet = ready.unmet(&facts, Some(&values));
        if !plan.unmet.is_empty() {
            return Ok(plan);
        }

        let name = plan.name.clone();
        let skip = |field: &str, err: &EditError| Skipped {
            uid: target.uid,
            name: name.clone(),
            field: field.to_owned(),
            reason: err.to_string(),
            code: err.code(),
            params: err.params().into_iter().collect(),
        };
        plan.skipped = ready.closed.iter().map(|(field, err)| skip(field, err)).collect();
        for (place, operation) in ready.placed_operations(&facts) {
            let field = &ready.fields[place];
            let settled = match operation {
                Ok(operation) => settle(field, operation, values[place], ready.template.keep_better),
                Err(err) => Settled::Skip(err),
            };
            // A goalkeeper's squad status is not for an outfield player, nor the other way round.
            let settled = match settled {
                Settled::Change { new, .. } => match self.check_choice(&target, field, new) {
                    Ok(()) => settled,
                    Err(err) => Settled::Skip(err),
                },
                settled => settled,
            };
            match settled {
                Settled::Change { old, new } => plan.planned.push(Planned {
                    target,
                    uid: target.uid,
                    name: name.clone(),
                    field: field.key.clone(),
                    old,
                    new,
                }),
                Settled::Kept(value) => plan.kept.push(Kept { field: field.key.clone(), value }),
                Settled::Skip(err) => plan.skipped.push(skip(&field.key, &err)),
            }
        }

        if let Subject::Player(player) = subject {
            let mut leave = |step: ListStep, err: &MoveError| {
                plan.left.push(LeftOut {
                    step,
                    reason: err.to_string(),
                    code: err.code(),
                    params: err.params().into_iter().collect(),
                });
            };
            let open = || ready.lists.map_or(Ok(()), |lock| Err(MoveError::Locked(lock)));
            if ready.has(ListStep::Heal) {
                match open().and_then(|()| self.plan_heal(player)) {
                    Ok(heal) => plan.heal = Some(heal),
                    Err(err) => leave(ListStep::Heal, &err),
                }
            }
            if ready.has(ListStep::KeepPlaying) {
                let planned = open().and_then(|()| match &ready.retirements {
                    Some(lists) => self.plan_keep_playing_in(lists, player),
                    None => self.plan_keep_playing(player),
                });
                match planned {
                    Ok(retirement) => plan.retirement = Some(retirement),
                    Err(err) => leave(ListStep::KeepPlaying, &err),
                }
            }
        }
        Ok(plan)
    }

    /// Works out a template for each of `subjects`. Refused, once for all of them, where one of its fields is changed
    /// one at a time or would not be written.
    pub fn plan_template_for<'s>(
        &self,
        ready: &Ready<'_>,
        subjects: impl Iterator<Item = Subject<'s>>,
    ) -> Result<MassPlan, TemplateError> {
        if let Some((field, err)) = ready.closed.first() {
            return Err(TemplateError::Edit(match err {
                EditError::Locked { lock, .. } => EditError::Locked { field: field.clone(), lock: *lock },
                _ => EditError::UnknownField { entity: ready.template.entity, key: field.clone() },
            }));
        }
        let changed = ready.steps.iter().flat_map(|step| &step.places).map(|&place| &ready.fields[place]);
        if let Some(field) = changed.into_iter().find(|field| !field.mass) {
            let reason = ONE_AT_A_TIME;
            return Err(TemplateError::Edit(EditError::Unsupported { field: field.key.clone(), reason }));
        }
        let mut mass = MassPlan::default();
        for subject in subjects {
            let target = subject.target();
            let plan = match self.plan_template(ready, subject) {
                Ok(plan) => plan,
                // Someone who cannot be read is left alone, with every value he would have got.
                Err(TemplateError::Edit(err)) => {
                    mass.matching += 1;
                    mass.skipped.push(Skipped {
                        uid: target.uid,
                        name: subject.name().to_owned(),
                        field: ready.fields.first().map(|field| field.key.clone()).unwrap_or_default(),
                        reason: err.to_string(),
                        code: err.code(),
                        params: err.params().into_iter().collect(),
                    });
                    continue;
                }
                Err(err) => return Err(err),
            };
            if !plan.unmet.is_empty() {
                continue;
            }
            mass.matching += 1;
            mass.unchanged += usize::from(plan.changes() == 0);
            if let Some(heal) = &plan.heal {
                mass.heals.push((plan.uid, plan.name.clone(), heal.injuries));
            }
            if let Some(retirement) = &plan.retirement {
                mass.keeps_playing.push((plan.uid, plan.name.clone(), retirement.date));
            }
            mass.planned.extend(plan.planned);
            mass.skipped.extend(plan.skipped);
        }
        Ok(mass)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::edit::fields;
    use crate::health::Check;

    fn all(entity: Entity) -> Vec<Field> {
        fields(&crate::layout_for(27).expect("FM27 layout"), entity)
    }

    fn named(key: &str) -> Field {
        all(Entity::Player).into_iter().find(|field| field.key == key).expect(key)
    }

    fn facts(age: u16, goalkeeper: bool) -> Facts {
        Facts { age: Some(age), goalkeeper, today: FmDate::from_number(20260718) }
    }

    fn template(steps: Vec<Step>) -> Template {
        Template { name: "Youth plan".into(), entity: Entity::Player, only: Vec::new(), keep_better: false, steps }
    }

    /// The template of the module's own example.
    const EXAMPLE: &str = r#"{
        "fmlibreTemplate": 1,
        "name": "Youth plan",
        "entity": "player",
        "only": [{ "field": "age", "atMost": 21 }],
        "keepBetter": true,
        "steps": [
            { "field": "potential_ability", "add": 15 },
            { "field": "personality.professionalism", "atLeast": 15 },
            { "field": "attribute.injury_proneness", "atMost": 6 },
            { "group": "technical", "for": "outfield", "atLeastByAge": [[16, 11], [21, 14]] },
            { "do": "heal" }
        ]
    }"#;

    #[test]
    fn a_template_reads_back_from_the_text_it_is_shared_as() {
        let read = Template::from_text(EXAMPLE).expect("a template");
        assert_eq!(read.only, vec![Condition { field: "age".into(), at_least: None, at_most: Some(21) }]);
        assert!(read.keep_better);
        assert_eq!(
            read.steps,
            vec![
                Step::field("potential_ability", Change::Add(15)),
                Step::field("personality.professionalism", Change::AtLeast(15)),
                Step::field("attribute.injury_proneness", Change::AtMost(6)),
                Step::group("technical", Who::Outfield, Change::AtLeastByAge(vec![(16, 11), (21, 14)])),
                Step::List { list: ListStep::Heal },
            ]
        );
        assert!(read.check(&all(Entity::Player)).is_ok());
        assert_eq!(Template::from_text(&read.to_text()).expect("its own text"), read);
        // A file saved with a byte order mark reads too.
        assert_eq!(Template::from_text(&format!("\u{feff}{}\n", read.to_text())).expect("with a mark"), read);
    }

    #[test]
    fn what_is_no_template_is_refused_and_told_why() {
        let code = |text: &str| Template::from_text(text).expect_err("no template").code();
        assert_eq!(code("hello"), "template.notOne");
        assert_eq!(code("{}"), "template.notOne");
        assert_eq!(code(r#"{ "name": "x", "entity": "player", "steps": [] }"#), "template.notOne");
        assert_eq!(code(r#"{ "fmlibreTemplate": 1, "name": "x", "entity": "player" }"#), "mass.noOperations");
        let odd = r#"{ "fmlibreTemplate": 1, "name": "x", "entity": "player",
            "steps": [{ "field": "height", "set": 190 }, { "field": "height", "double": 2 }] }"#;
        assert!(matches!(Template::from_text(odd), Err(TemplateError::Step { number: 2 })));
        // A step says one thing.
        for step in [
            r#"{ "field": "attribute.pace", "atLeast": 10, "atMost": 15 }"#,
            r#"{ "field": "attribute.pace", "group": "mental", "set": 15 }"#,
            r#"{ "field": "attribute.pace", "set": 15, "unless": "injured" }"#,
            r#"{ "field": "attribute.pace" }"#,
            r#"{ "set": 15 }"#,
            r#"{ "do": "heal", "set": 15 }"#,
            r#"{ "do": "teleport" }"#,
            "15",
        ] {
            let text = format!(r#"{{ "fmlibreTemplate": 1, "name": "x", "entity": "player", "steps": [{step}] }}"#);
            assert!(matches!(Template::from_text(&text), Err(TemplateError::Step { number: 1 })), "{step}");
        }

        let table = all(Entity::Player);
        let refused = |steps: Vec<Step>| template(steps).check(&table).expect_err("refused").code();
        assert_eq!(refused(Vec::new()), "mass.noOperations");
        assert_eq!(refused(vec![Step::field("attribute.telepathy", Change::Set(20))]), "edit.unknownField");
        assert_eq!(refused(vec![Step::field("attribute.pace", Change::Set(21))]), "edit.outOfRange");
        assert_eq!(refused(vec![Step::group("magic", Who::Anyone, Change::Set(20))]), "template.step");
        assert_eq!(refused(vec![Step::field("contract.expires", Change::Add(1))]), "edit.unsupported");
        assert_eq!(refused(vec![Step::field("attribute.pace", Change::Set(20)); MOST_STEPS + 1]), "template.tooLong");
        let with = |field: &str, at_least, at_most| Template {
            only: vec![Condition { field: field.into(), at_least, at_most }],
            ..template(vec![Step::field("attribute.pace", Change::Set(20))])
        };
        assert!(with("age", Some(18), Some(21)).check(&table).is_ok());
        assert!(with("position.st", Some(15), None).check(&table).is_ok());
        assert_eq!(with("age", None, None).check(&table).expect_err("no limit").code(), "template.condition");
        assert_eq!(
            with("age", Some(22), Some(21)).check(&table).expect_err("out of order").code(),
            "template.condition"
        );
        assert_eq!(
            with("shoe_size", Some(40), None).check(&table).expect_err("no such value").code(),
            "edit.unknownField"
        );
        // Healing is a player's, and a club has no age.
        let club = Template { entity: Entity::Club, ..template(vec![Step::List { list: ListStep::Heal }]) };
        assert!(matches!(club.check(&all(Entity::Club)), Err(TemplateError::Step { number: 1 })));
        let club = Template { entity: Entity::Club, ..with("age", Some(1), None) };
        assert_eq!(club.check(&all(Entity::Club)).expect_err("no age").code(), "template.condition");
    }

    #[test]
    fn the_values_kept_before_templates_had_steps_are_steps_now() {
        let file = r#"{ "name": "Mine", "entity": "player", "values": [{ "field": "attribute.pace", "value": 77 }] }"#;
        let read: Template = serde_json::from_str(file).expect("an earlier template");
        assert_eq!(
            read,
            Template { name: "Mine".into(), ..template(vec![Step::field("attribute.pace", Change::Stored(77))]) }
        );
        let written = serde_json::to_string(&read).expect("written");
        assert_eq!(written, r#"{"name":"Mine","entity":"player","steps":[{"field":"attribute.pace","stored":77}]}"#);
        assert_eq!(serde_json::from_str::<Template>(&written).expect("read"), read);
    }

    #[test]
    fn a_later_step_for_a_field_takes_the_place_of_an_earlier_one() {
        let table = all(Entity::Player);
        let mental = template(vec![
            Step::group("mental", Who::Anyone, Change::AtLeast(12)),
            Step::field("attribute.determination", Change::Set(16)),
            Step::group("goalkeeping", Who::Goalkeepers, Change::AtLeast(14)),
        ]);
        let ready = Ready::new(&mental, &table, None, |_| None).expect("ready");
        let of = |facts: &Facts, key: &str| {
            let found = ready.operations(facts).into_iter().find(|(field, _)| field.key == key);
            found.map(|(_, operation)| operation.expect("an operation"))
        };
        let outfield = facts(20, false);
        assert_eq!(of(&outfield, "attribute.vision"), Some(Operation::AtLeast { value: 60 }));
        assert_eq!(of(&outfield, "attribute.determination"), Some(Operation::Set { value: 80 }));
        assert_eq!(of(&outfield, "attribute.handling"), None);
        assert_eq!(of(&facts(20, true), "attribute.handling"), Some(Operation::AtLeast { value: 70 }));
        let named: Vec<&str> = ready.operations(&outfield).iter().map(|(field, _)| field.key.as_str()).collect();
        assert_eq!(named.len(), named.iter().collect::<std::collections::BTreeSet<_>>().len());
    }

    #[test]
    fn a_template_is_only_for_those_who_meet_its_conditions() {
        let table = all(Entity::Player);
        let strikers = Template {
            only: vec![
                Condition { field: "age".into(), at_least: Some(18), at_most: Some(21) },
                Condition { field: "attribute.pace".into(), at_least: Some(15), at_most: None },
            ],
            ..template(vec![Step::field("potential_ability", Change::Add(15))])
        };
        let ready = Ready::new(&strikers, &table, None, |_| None).expect("ready");
        // His potential, then his pace: 77 is shown as 15, 72 as 14.
        let values = |pace: Option<i64>| [Some(150), pace];
        assert!(ready.unmet(&facts(19, false), Some(&values(Some(77)))).is_empty());
        assert_eq!(
            ready.unmet(&facts(22, false), None),
            vec![Unmet { condition: strikers.only[0].clone(), value: Some(22) }]
        );
        assert!(ready.unmet(&facts(19, false), None).is_empty());
        let slow = ready.unmet(&facts(19, false), Some(&values(Some(72))));
        assert_eq!(slow, vec![Unmet { condition: strikers.only[1].clone(), value: Some(14) }]);
        // Nobody meets a condition on what he does not have, or what is not known.
        assert_eq!(ready.unmet(&facts(19, false), Some(&values(None)))[0].value, None);
        assert_eq!(ready.unmet(&Facts::default(), None).len(), 1);
    }

    #[test]
    fn a_better_value_stays_where_the_template_says_so() {
        let settled = |key: &str, operation: Operation, value: i64, keep: bool| match settle(
            &named(key),
            operation,
            Some(value),
            keep,
        ) {
            Settled::Change { new, .. } => Some(new),
            Settled::Kept(_) => None,
            Settled::Skip(err) => panic!("{key}: {err}"),
        };
        assert_eq!(settled("attribute.pace", Operation::Set { value: 60 }, 80, false), Some(60));
        assert_eq!(settled("attribute.pace", Operation::Set { value: 60 }, 80, true), None);
        assert_eq!(settled("attribute.pace", Operation::Set { value: 60 }, 40, true), Some(60));
        assert_eq!(settled("attribute.pace", Operation::Add { amount: -10 }, 80, true), None);
        // Lower is better there.
        assert_eq!(settled("attribute.injury_proneness", Operation::Set { value: 30 }, 10, true), None);
        assert_eq!(settled("attribute.injury_proneness", Operation::Set { value: 30 }, 70, true), Some(30));
        // Neither way is better: a wage, and a trait taken away.
        assert_eq!(settled("contract.wage", Operation::Set { value: 1_000 }, 5_000, true), Some(1_000));
        assert_eq!(settled("trait.3", Operation::Set { value: 0 }, 1, true), Some(0));
    }

    #[test]
    fn a_value_by_age_takes_the_last_one_past_the_list() {
        let ability = named("current_ability");
        let by_age = Change::AtLeastByAge(vec![(15, 110), (17, 130)]);
        let at = |age| by_age.operation(&ability, &facts(age, false)).expect("an operation");
        assert_eq!(at(14), Operation::AtLeast { value: 110 });
        assert_eq!(at(15), Operation::AtLeast { value: 110 });
        assert_eq!(at(16), Operation::AtLeast { value: 130 });
        assert_eq!(at(30), Operation::AtLeast { value: 130 });
        // Without an age there is nothing to go by.
        let unknown = Facts { age: None, ..facts(0, false) };
        assert!(matches!(by_age.operation(&ability, &unknown), Err(EditError::Unsupported { .. })));
    }

    #[test]
    fn a_value_the_game_shows_as_asked_already_stays() {
        let (fitness, proneness) = (named("attribute.natural_fitness"), named("attribute.injury_proneness"));
        let best = Operation::AtLeast { value: fitness.scale.stored(20) };
        // 98 shows as 20 already; 97 shows as 19.
        assert!(matches!(settle(&fitness, best, Some(98), false), Settled::Kept(98)));
        assert!(matches!(settle(&fitness, best, Some(97), false), Settled::Change { old: 97, new: 100 }));
        assert!(matches!(settle(&fitness, best, Some(100), false), Settled::Kept(100)));
        let least = Operation::AtMost { value: proneness.scale.stored(1) };
        assert!(matches!(settle(&proneness, least, Some(7), false), Settled::Kept(7)));
        assert!(matches!(settle(&proneness, least, Some(8), false), Settled::Change { old: 8, new: 5 }));
        assert!(matches!(settle(&proneness, least, Some(3), false), Settled::Kept(3)));
        // Money is shown as stored: a pound more is a change.
        let clubs = all(Entity::Club);
        let balance = clubs.iter().find(|field| field.key == "finance.balance").expect("balance");
        let rich = Operation::AtLeast { value: 500_000_000 };
        assert!(matches!(settle(balance, rich, Some(499_999_999), false), Settled::Change { new: 500_000_000, .. }));
        assert!(matches!(settle(balance, rich, Some(-20_000_000), false), Settled::Change { new: 500_000_000, .. }));
        assert!(matches!(settle(balance, rich, Some(900_000_000), false), Settled::Kept(900_000_000)));
        assert!(matches!(settle(balance, rich, None, false), Settled::Skip(EditError::NoRecord { .. })));
    }

    #[test]
    fn a_field_the_layout_lacks_or_a_check_closed_is_left_alone_and_said() {
        let table = all(Entity::Club);
        let odd = Template {
            entity: Entity::Club,
            ..template(vec![
                Step::field("finance.balance", Change::AtLeast(1)),
                Step::field("finance.nothing", Change::AtLeast(1)),
                Step::field("facilities.training", Change::AtLeast(20)),
            ])
        };
        let ready = Ready::new(&odd, &table, None, |field| {
            field.key.starts_with("facilities.").then_some(Lock::Failed(Check::Clubs))
        });
        let ready = ready.expect("ready");
        assert_eq!(ready.operations(&Facts::default()).len(), 1);
        let left: Vec<(&str, &str)> = ready.closed.iter().map(|(key, err)| (key.as_str(), err.code())).collect();
        assert_eq!(left[0], ("finance.nothing", "edit.unknownField"));
        assert_eq!(left[1].0, "facilities.training");
        // What closes the whole game to the editor refuses the template.
        let closed = Ready::new(&odd, &table, None, |_| Some(Lock::SaveChanged)).expect_err("closed");
        assert_eq!(closed.code(), "guard.saveChanged");
    }
}
