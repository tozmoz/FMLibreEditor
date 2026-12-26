//! Recipes: the templates the app comes with, such as "Make a wonderkid" (see [`crate::templates`] for what a template
//! is and how one is worked out).
//!
//! A new recipe is a new entry here, and its name in the app's dictionaries. No step makes a value worse than it is:
//! every one raises a value to a floor or lowers one to a ceiling where lower is better, and leaves a value that is past
//! it already as it is.

use std::sync::LazyLock;

use serde::Serialize;

use crate::edit::Entity;
use crate::templates::{Change, Condition, ListStep, Step, Template, TemplateError, Who};

/// A template the app comes with.
#[derive(Debug, Serialize)]
pub struct Recipe {
    /// What the app calls it by, and names it from: `wonderkid`.
    pub key: &'static str,
    /// What it does; its name is empty, as the app names it in the user's language.
    pub template: Template,
}

/// The oldest player the game's press calls a wonderkid.
const WONDERKID_AGE: i64 = 21;

/// A wonderkid's current ability by age: good enough to play now, with room to grow into his potential.
const WONDERKID_ABILITY: [(u16, i64); 7] =
    [(15, 110), (16, 120), (17, 130), (18, 140), (19, 150), (20, 155), (21, 160)];

/// The least a wonderkid's technical (or goalkeeping), mental and physical attributes are, by age: about what a
/// player of that current ability has across the board. The game grows them on from there.
const WONDERKID_ATTRIBUTES: [(u16, i64); 5] = [(15, 10), (16, 11), (18, 12), (20, 13), (21, 14)];

fn at_least(key: &str, value: i64) -> Step {
    Step::field(key, Change::AtLeast(value))
}

fn at_most(key: &str, value: i64) -> Step {
    Step::field(key, Change::AtMost(value))
}

fn recipe(key: &'static str, entity: Entity, oldest: Option<i64>, steps: Vec<Step>) -> Recipe {
    let only = oldest.map(|age| Condition { field: "age".to_owned(), at_least: None, at_most: Some(age) });
    let only = only.into_iter().collect();
    Recipe { key, template: Template { name: String::new(), entity, only, keep_better: false, steps } }
}

/// Every recipe, in the order the app offers them.
static RECIPES: LazyLock<Vec<Recipe>> = LazyLock::new(|| {
    let young = || Change::AtLeastByAge(WONDERKID_ATTRIBUTES.to_vec());
    vec![
        // A player of 21 or younger: world-class potential, an ability and attributes that fit his age, and the hidden
        // attributes and personality that let him get there. His positions, feet, traits, contract and reputation stay.
        recipe(
            "wonderkid",
            Entity::Player,
            Some(WONDERKID_AGE),
            vec![
                at_least("potential_ability", 180),
                Step::field("current_ability", Change::AtLeastByAge(WONDERKID_ABILITY.to_vec())),
                Step::group("technical", Who::Outfield, young()),
                Step::group("goalkeeping", Who::Goalkeepers, young()),
                Step::group("mental", Who::Anyone, young()),
                Step::group("physical", Who::Anyone, young()),
                // After the groups: a later step for a field takes the place of an earlier one.
                at_least("attribute.determination", 16),
                at_least("attribute.consistency", 15),
                at_least("attribute.important_matches", 15),
                at_most("attribute.injury_proneness", 6),
                at_least("personality.ambition", 16),
                at_least("personality.professionalism", 17),
                at_least("personality.pressure", 15),
            ],
        ),
        // As hard to injure as the game lets a player be, and over the injuries he has now.
        recipe(
            "injuryProof",
            Entity::Player,
            None,
            vec![
                Step::List { list: ListStep::Heal },
                at_most("attribute.injury_proneness", 1),
                at_least("attribute.natural_fitness", 20),
                at_least("attribute.stamina", 15),
            ],
        ),
        // He plays on: no retirement planned, a contract that runs three more years at least, and the two values that
        // slow a player's decline. It does not hold his attributes: Freeze attributes does that while the editor is
        // open.
        recipe(
            "longCareer",
            Entity::Player,
            None,
            vec![
                Step::List { list: ListStep::KeepPlaying },
                Step::field(crate::edit::CONTRACT_EXPIRES, Change::YearsAhead(3)),
                at_least("attribute.natural_fitness", 20),
                at_least("personality.professionalism", 18),
            ],
        ),
        // Money for anything: the balance, the transfer budget and the wage budget (pounds, a week for the wages). Not
        // `finance.wage_budget`, what the club's wages come to now: the game takes it from the wage budget, so raising
        // it too would leave no room.
        recipe(
            "richClub",
            Entity::Club,
            None,
            vec![
                at_least("finance.balance", 500_000_000),
                at_least("finance.transfer_budget", 200_000_000),
                at_least("finance.total_wage_budget", 6_000_000),
            ],
        ),
        // Every facility at its best.
        recipe(
            "topFacilities",
            Entity::Club,
            None,
            vec![
                at_least("facilities.training", 20),
                at_least("facilities.youth_facilities", 20),
                at_least("facilities.youth_coaching", 20),
                at_least("facilities.youth_recruitment", 20),
                at_least("facilities.corporate", 20),
            ],
        ),
    ]
});

/// Every recipe, in the order the app offers them.
pub fn recipes() -> &'static [Recipe] {
    &RECIPES
}

/// The template of the recipe called `key`.
pub fn recipe_template(key: &str) -> Result<&'static Template, TemplateError> {
    let found = recipes().iter().find(|recipe| recipe.key == key);
    found.map(|recipe| &recipe.template).ok_or_else(|| TemplateError::NoRecipe { key: key.to_owned() })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::coded::Coded;
    use crate::date::FmDate;
    use crate::edit::{Field, fields, lower_is_better};
    use crate::mass::Operation;
    use crate::templates::{Facts, Ready};

    fn all(entity: Entity) -> Vec<Field> {
        fields(&crate::layout_for(27).expect("FM27 layout"), entity)
    }

    fn facts(age: u16, goalkeeper: bool) -> Facts {
        Facts { age: Some(age), goalkeeper, today: FmDate::from_number(20260718) }
    }

    /// What the recipe `key` does to someone, field by field, with what cannot be worked out.
    fn operations(key: &str, facts: Facts) -> Vec<(Field, Result<Operation, &'static str>)> {
        let template = recipe_template(key).expect(key);
        let ready = Ready::new(template, &all(template.entity), facts.today, |_| None).expect("ready");
        assert!(ready.closed().is_empty(), "{key} names a field the layout does not have");
        let found = ready.operations(&facts).into_iter();
        found.map(|(field, operation)| (field.clone(), operation.map_err(|err| err.code()))).collect()
    }

    fn operation(operations: &[(Field, Result<Operation, &'static str>)], key: &str) -> Option<Operation> {
        let found = operations.iter().find(|(field, _)| field.key == key);
        found.map(|(_, operation)| operation.expect("an operation"))
    }

    #[test]
    fn every_recipe_is_made_of_fields_the_editor_writes() {
        let mut keys = Vec::new();
        for Recipe { key, template } in recipes() {
            assert!(!keys.contains(key), "{key} is there twice");
            keys.push(key);
            template.check(&all(template.entity)).unwrap_or_else(|err| panic!("{key}: {err}"));
            // For a goalkeeper and for an outfield player, old and young: every operation is one a mass edit takes.
            for goalkeeper in [false, true] {
                for age in [15, 21] {
                    let operations = operations(key, facts(age, goalkeeper));
                    assert!(!operations.is_empty(), "{key}");
                    for (field, operation) in &operations {
                        assert!(operation.expect(key).check(field).is_ok(), "{key}: {}", field.key);
                    }
                }
            }
        }
        // The app lists them by kind of thing.
        let players = recipes().iter().filter(|recipe| recipe.template.entity == Entity::Player).count();
        assert_eq!((players, recipes().len() - players), (3, 2));
        assert_eq!(recipe_template("nothing").expect_err("no such recipe").code(), "recipe.unknown");
    }

    #[test]
    fn no_recipe_makes_a_value_worse() {
        for Recipe { key, .. } in recipes() {
            for (field, operation) in operations(key, facts(18, false)) {
                let operation = operation.expect(key);
                let lower = lower_is_better(&field.key);
                // A ceiling only where lower is better; everything else is a floor.
                match operation {
                    Operation::AtLeast { .. } | Operation::AtLeastByYears { .. } => {
                        assert!(!lower, "{key}: {}", field.key)
                    }
                    Operation::AtMost { .. } => assert!(lower, "{key}: {}", field.key),
                    other => panic!("{key}: {} is {other:?}", field.key),
                }
                // Whatever the value is, it only ever moves the good way.
                for old in [field.min, (field.min + field.max) / 2, field.max] {
                    let new = operation.apply(&field, old);
                    assert!(if lower { new <= old } else { new >= old }, "{key}: {} {old} -> {new}", field.key);
                }
            }
        }
    }

    #[test]
    fn a_wonderkid_gets_what_his_age_asks_for() {
        let young = operations("wonderkid", facts(16, false));
        let older = operations("wonderkid", facts(21, false));
        assert_eq!(operation(&young, "potential_ability"), Some(Operation::AtLeast { value: 180 }));
        assert_eq!(operation(&young, "current_ability"), Some(Operation::AtLeast { value: 120 }));
        assert_eq!(operation(&older, "current_ability"), Some(Operation::AtLeast { value: 160 }));
        // Attributes are stored five to a point: 11 is 55, 14 is 70.
        assert_eq!(operation(&young, "attribute.passing"), Some(Operation::AtLeast { value: 55 }));
        assert_eq!(operation(&older, "attribute.passing"), Some(Operation::AtLeast { value: 70 }));
        // The step for determination comes after its group's, and takes its place.
        assert_eq!(operation(&young, "attribute.determination"), Some(Operation::AtLeast { value: 80 }));
        assert_eq!(operation(&young, "attribute.injury_proneness"), Some(Operation::AtMost { value: 30 }));
        assert_eq!(operation(&young, "personality.professionalism"), Some(Operation::AtLeast { value: 17 }));
        // An outfield player keeps his goalkeeping, a goalkeeper his technical attributes; feet, positions, traits and
        // the rest of the hidden attributes are nobody's to change.
        assert_eq!(operation(&young, "attribute.handling"), None);
        let keeper = operations("wonderkid", facts(16, true));
        assert_eq!(operation(&keeper, "attribute.handling"), Some(Operation::AtLeast { value: 55 }));
        assert_eq!(operation(&keeper, "attribute.passing"), None);
        assert!(operation(&keeper, "attribute.pace").is_some());
        for untouched in
            ["attribute.left_foot", "attribute.dirtiness", "attribute.versatility", "position.st", "trait.3"]
        {
            assert_eq!(operation(&young, untouched), None, "{untouched}");
        }
        assert_eq!(recipe_template("wonderkid").expect("wonderkid").only[0].at_most, Some(21));
    }

    #[test]
    fn a_long_career_runs_three_years_on_from_the_game_s_date() {
        let career = operations("longCareer", facts(34, false));
        let expires = operation(&career, "contract.expires").expect("the contract's end");
        assert_eq!(expires, Operation::AtLeastByYears { value: 20290718 });
        // A contract to 30 June 2027 runs to 30 June 2030; one that runs longer already stays.
        let field = all(Entity::Player).into_iter().find(|field| field.key == "contract.expires").expect("the field");
        assert_eq!(expires.apply(&field, 20270630), 20300630);
        assert_eq!(expires.apply(&field, 20310630), 20310630);
        let steps = &recipe_template("longCareer").expect("longCareer").steps;
        assert!(steps.contains(&Step::List { list: ListStep::KeepPlaying }));
        // Without the game's date the contract is left alone, and the rest still planned.
        let dateless = operations("longCareer", Facts { today: None, ..facts(34, false) });
        assert!(operation(&dateless, "attribute.natural_fitness").is_some());
        let expires = dateless.iter().find(|(field, _)| field.key == "contract.expires").expect("the contract's end");
        assert_eq!(expires.1, Err("edit.unsupported"));
    }
}
