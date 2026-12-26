//! Copying a player's values onto another, mixing the values of a few, and building a player of a wanted ability: the
//! window works the values out from what the game holds, shows them, and has them written here as one batch.

use fmlibre_core::{Role, Typical, TypicalRequest, roles_at, typical_player};
use serde::Serialize;
use tauri::State;

use crate::{AppState, Entity, Failure, FieldEdit, MassFailure, MassReport, not_connected, not_found};

/// The most values one batch writes to someone: every field a player has fits.
const MOST_VALUES: usize = 400;

/// What `typical_attributes` answers: the typical player, and the roles he could be built for.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Shape {
    #[serde(flatten)]
    typical: Typical,
    roles: Vec<&'static Role>,
}

/// What a player at home in `position` with the current ability `ability` and the age `age` typically looks like, by
/// the game's own players close to that: women for a woman, men for a man, as the player `uid` is. None where the save
/// has nobody at home in the position.
#[tauri::command(async)]
pub(crate) fn typical_attributes(
    state: State<'_, AppState>,
    uid: u32,
    position: String,
    ability: u16,
    age: Option<u16>,
) -> Result<Option<Shape>, Failure> {
    let guard = state.lock()?;
    let connection = guard.as_ref().ok_or_else(not_connected)?;
    let player = connection.players.get(uid).ok_or_else(|| not_found(Entity::Player, uid))?;
    let request = TypicalRequest { position: &position, ability, age, woman: player.woman };
    let typical = typical_player(connection.players.iter().filter(|other| other.uid != uid), request);
    Ok(typical.map(|typical| Shape { typical, roles: roles_at(&position) }))
}

/// Writes `edits` (values as stored) to one player, member of staff or club as one batch, which `undo_batch` takes
/// back: each value with the checks an edit has, a value the game holds already left alone, and what is refused said.
#[tauri::command(async)]
pub(crate) fn apply_values(
    state: State<'_, AppState>,
    entity: Entity,
    uid: u32,
    mut edits: Vec<FieldEdit>,
) -> Result<MassReport, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    connection.refuse_after_load()?;
    edits.truncate(MOST_VALUES);
    let (_, name) = connection.target(entity, uid)?;
    let batch = connection.fresh_id();
    let done = connection.apply_edits(entity, uid, edits, Some(batch))?;
    let failed = done.failed.into_iter();
    let failed = failed.map(|failed| MassFailure { uid, name: name.clone(), field: failed.field, error: failed.error });
    Ok(MassReport { batch, applied: done.applied.len(), failed: failed.collect() })
}
