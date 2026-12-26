//! What a player of a position, an ability and an age typically looks like: the mean of each attribute over the game's
//! own players who are close to that, the closer ones counting more. The app's player builder starts from it, so that a
//! made-up set of attributes has the shape the game gives its own players: a centre back tackles better than he
//! finishes, and a seventeen-year-old is quicker than he is strong.

use std::collections::BTreeMap;

use serde::Serialize;

use crate::details::{ATTRIBUTE_GROUPS, POSITIONS};
use crate::filter::attribute_keys;
use crate::players::PlayerSummary;

/// The least rating at the position for a player to be looked at: he is at home there.
const AT_HOME: u8 = 18;

/// How far from the ability asked for a player still counts for much, in points, tried in turn: the first at which
/// enough players count. Few are as good as the best, or as bad as the worst.
const ABILITY_WIDTHS: [f32; 4] = [6.0, 12.0, 24.0, 60.0];

/// How far from the age asked for, in years.
const AGE_WIDTH: f32 = 2.5;

/// What a player of quite another age still counts for: ability says more about the attributes than age does.
const OTHER_AGE: f32 = 0.1;

/// How many players' worth of weight is enough.
const ENOUGH: f32 = 12.0;

/// One attribute over those players, on the scale the game shows (1–20).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TypicalAttribute {
    pub mean: f32,
    /// How far from the mean the players are, as a standard deviation.
    pub spread: f32,
}

/// What [`typical_player`] finds.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Typical {
    /// How many players it was worked out from.
    pub players: usize,
    /// Every attribute, by its key without a group: `tackling`, `left_foot`.
    pub attributes: BTreeMap<&'static str, TypicalAttribute>,
    /// The other positions, by key, as those players are rated in them on average.
    pub positions: BTreeMap<&'static str, f32>,
    pub height_cm: u16,
}

/// Which players to look at.
#[derive(Debug, Clone, Copy)]
pub struct TypicalRequest<'a> {
    /// The key of the position, of [`POSITIONS`]: `mc`.
    pub position: &'a str,
    pub ability: u16,
    pub age: Option<u16>,
    /// Whether to look at women or at men; at everyone where it is not known.
    pub woman: Option<bool>,
}

/// The typical player for `request` among `players`; none where nobody is at home in the position, or there is no such
/// position.
pub fn typical_player<'a>(
    players: impl IntoIterator<Item = &'a PlayerSummary>,
    request: TypicalRequest<'_>,
) -> Option<Typical> {
    let place = POSITIONS.iter().position(|&key| key == request.position)?;
    let keys: Vec<&'static str> = attribute_keys(ATTRIBUTE_GROUPS).collect();
    let near: Vec<&PlayerSummary> = players
        .into_iter()
        .filter(|player| player.position_ratings[place] >= AT_HOME && player.attributes.len() == keys.len())
        .filter(|player| request.woman.is_none() || player.woman.is_none() || player.woman == request.woman)
        .collect();
    let weigh = |width: f32| -> Vec<f32> {
        near.iter()
            .map(|player| {
                let off = (f32::from(player.current_ability) - f32::from(request.ability)) / width;
                let age = match (request.age, player.age) {
                    (Some(asked), Some(age)) => {
                        let years = (f32::from(age) - f32::from(asked)) / AGE_WIDTH;
                        OTHER_AGE + (1.0 - OTHER_AGE) * (-years * years).exp()
                    }
                    _ => 1.0,
                };
                (-off * off).exp() * age
            })
            .collect()
    };
    let weights = ABILITY_WIDTHS
        .iter()
        .map(|&width| weigh(width))
        .find(|weights| weights.iter().sum::<f32>() >= ENOUGH)
        .unwrap_or_else(|| weigh(ABILITY_WIDTHS[ABILITY_WIDTHS.len() - 1]));
    let total: f32 = weights.iter().sum();
    if total <= f32::EPSILON {
        return None;
    }
    let mean = |value: &dyn Fn(&PlayerSummary) -> f32| {
        near.iter().zip(&weights).map(|(player, weight)| value(player) * weight).sum::<f32>() / total
    };
    let attributes = keys
        .iter()
        .enumerate()
        .map(|(i, &key)| {
            let middle = mean(&|player| f32::from(player.attributes[i]));
            let square = mean(&|player| (f32::from(player.attributes[i]) - middle).powi(2));
            (key, TypicalAttribute { mean: middle, spread: square.max(0.0).sqrt() })
        })
        .collect();
    let positions = POSITIONS
        .iter()
        .enumerate()
        .map(|(i, &key)| (key, mean(&|player| f32::from(player.position_ratings[i]))))
        .collect();
    Some(Typical {
        players: weights.iter().filter(|&&weight| weight > 0.05).count(),
        attributes,
        positions,
        height_cm: mean(&|player| f32::from(player.height_cm)).round() as u16,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A centre back or a striker whose tackling and finishing are as given, the other attributes at 10.
    fn player(place: &str, ability: u16, age: u16, tackling: u8, finishing: u8) -> PlayerSummary {
        let keys: Vec<&str> = attribute_keys(ATTRIBUTE_GROUPS).collect();
        let mut player = PlayerSummary {
            attributes: vec![10; keys.len()],
            current_ability: ability,
            age: Some(age),
            ..PlayerSummary::test(1, "Made Up")
        };
        player.position_ratings[POSITIONS.iter().position(|&key| key == place).expect(place)] = 20;
        player.attributes[keys.iter().position(|&key| key == "tackling").expect("tackling")] = tackling;
        player.attributes[keys.iter().position(|&key| key == "finishing").expect("finishing")] = finishing;
        player
    }

    fn asked(position: &str, ability: u16) -> TypicalRequest<'_> {
        TypicalRequest { position, ability, age: Some(25), woman: None }
    }

    #[test]
    fn it_looks_at_the_players_of_the_position_close_to_the_ability() {
        let mut players = Vec::new();
        for _ in 0..30 {
            players.push(player("dc", 150, 25, 16, 6));
            players.push(player("dc", 80, 25, 9, 4));
            players.push(player("st", 150, 25, 5, 17));
        }
        let typical = typical_player(&players, asked("dc", 150)).expect("a centre back");
        assert!((typical.attributes["tackling"].mean - 16.0).abs() < 0.1);
        assert!((typical.attributes["finishing"].mean - 6.0).abs() < 0.1);
        assert_eq!(typical.players, 30);
        let weaker = typical_player(&players, asked("dc", 80)).expect("a weaker one");
        assert!((weaker.attributes["tackling"].mean - 9.0).abs() < 0.1);
        let striker = typical_player(&players, asked("st", 150)).expect("a striker");
        assert!((striker.attributes["finishing"].mean - 17.0).abs() < 0.1);
        assert!((striker.positions["st"] - 20.0).abs() < 0.1);
    }

    #[test]
    fn age_counts_and_ability_counts_more() {
        let mut players = Vec::new();
        for _ in 0..30 {
            players.push(player("dc", 150, 18, 13, 6));
            players.push(player("dc", 150, 30, 17, 6));
        }
        let young =
            typical_player(&players, TypicalRequest { age: Some(18), ..asked("dc", 150) }).expect("a young one");
        let old = typical_player(&players, TypicalRequest { age: Some(30), ..asked("dc", 150) }).expect("an old one");
        assert!(young.attributes["tackling"].mean < 14.0 && old.attributes["tackling"].mean > 16.0);
        // Nobody of that age: those of another age still say what the ability looks like.
        let none = typical_player(&players, TypicalRequest { age: Some(45), ..asked("dc", 150) }).expect("anyone");
        assert!((none.attributes["tackling"].mean - 15.0).abs() < 0.1);
    }

    #[test]
    fn nobody_at_home_in_the_position_is_none() {
        let players = vec![player("dc", 150, 25, 16, 6)];
        assert!(typical_player(&players, asked("gk", 150)).is_none());
        assert!(typical_player(&players, asked("xx", 150)).is_none());
        assert!(typical_player(&players, asked("dc", 190)).is_some(), "the closest there are");
    }
}
