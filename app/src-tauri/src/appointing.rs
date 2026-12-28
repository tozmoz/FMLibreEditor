//! Managers for the clubs the Clubs list shows that have none (see `fmlibre_core`'s `appointments.rs`): who is proposed
//! for each, and the signings, made as one change.

use fmlibre_core::{
    ClubFilter, ClubSummary, MANAGER, ManagersRequest, MoveError, MoveTerms, NewStaffContract, ProposedManager,
    StaffChange,
};
use serde::{Deserialize, Serialize};
use tauri::{Manager, State};

use crate::{AppState, Connection, Failure, MassFailure, MassReport, not_connected};

/// The most clubs managers are proposed for at once, the best known first.
const MOST_CLUBS: usize = 200;

/// What the dialog shows: the clubs without a manager among those of the list, up to `MOST_CLUBS`.
#[derive(Serialize)]
pub(crate) struct ManagersPlan {
    /// How many of the list's clubs have no manager.
    total: usize,
    rows: Vec<ManagerRow>,
}

/// A club, who is proposed for it, if anyone is left, and why he cannot sign there.
#[derive(Serialize)]
struct ManagerRow {
    club: ClubSummary,
    manager: Option<ProposedManager>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<Failure>,
}

/// A manager to sign for a club, on `wage` pounds a week.
#[derive(Deserialize)]
pub(crate) struct Signing {
    club: u32,
    manager: u32,
    wage: i64,
}

impl Connection {
    /// Signs one manager, worked out from the game as it is now: refused where he has a club or the club a manager by
    /// now.
    fn appoint(&self, signing: &Signing) -> Result<(StaffChange, Option<NewStaffContract>), MoveError> {
        let &Signing { club, manager: uid, wage } = signing;
        let club = self.clubs.get(club).ok_or(MoveError::NotAClub { uid: club })?;
        let member = self.staff.get(uid).filter(|member| member.club_uid.is_none());
        let member = member.ok_or(MoveError::Moved { uid })?;
        let terms = MoveTerms { wage: Some(wage), expires: None };
        let plan = self.session.plan_staff_signing(member, club, MANAGER, terms)?;
        Ok((self.session.apply_staff_plan(&plan)?, plan.contract))
    }
}

/// A manager for each club without one that the club list's `query` and `filter` select, as `request` asks for them.
/// Only reads memory. Off the window's thread, as it looks at everyone without a club.
#[tauri::command]
pub(crate) async fn plan_managers(
    app: tauri::AppHandle,
    query: String,
    filter: Option<ClubFilter>,
    request: ManagersRequest,
) -> Result<ManagersPlan, Failure> {
    tauri::async_runtime::spawn_blocking(move || -> Result<ManagersPlan, Failure> {
        let state = app.state::<AppState>();
        let mut guard = state.lock()?;
        let connection = guard.as_mut().ok_or_else(not_connected)?;
        let mut filter = filter.unwrap_or_default();
        filter.no_manager = true;
        // Read again: the game may have filled a place since the list did.
        connection.vacant = None;
        connection.prepare_club_filter(&mut filter);
        // The best known first, as the list has them.
        let mut clubs = connection.clubs.search(&query);
        clubs.retain(|club| filter.matches(club));
        let total = clubs.len();
        clubs.truncate(MOST_CLUBS);
        let places = connection.session.propose_managers(&clubs, connection.staff.iter(), &request);
        let rows = places.into_iter().map(|place| ManagerRow {
            club: place.club,
            manager: place.manager,
            error: place.refused.map(|err| connection.with_names(err.into())),
        });
        Ok(ManagersPlan { total, rows: rows.collect() })
    })
    .await?
}

/// Signs the managers `signings` for their clubs, one after another, each worked out from the game as the one before
/// left it. Logged as one batch, which `undo_batch` undoes, the last one first; one that fails changes nothing, is
/// reported under his club, and the others go on.
#[tauri::command(async)]
pub(crate) fn appoint_managers(state: State<'_, AppState>, signings: Vec<Signing>) -> Result<MassReport, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    // Refused once, not once for every club.
    if let Some(lock) = connection.session.structure_lock() {
        return Err(MoveError::Locked(lock).into());
    }
    let batch = connection.fresh_id();
    let mut report = MassReport { batch, applied: 0, failed: Vec::new() };
    for signing in &signings {
        match connection.appoint(signing) {
            Ok((done, contract)) => {
                connection.log_staff(done, contract, Some(batch));
                report.applied += 1;
            }
            Err(err) => {
                let error = connection.with_names(err.into());
                let name = connection.club_name(signing.club);
                report.failed.push(MassFailure { uid: signing.club, name, field: "club".to_owned(), error });
            }
        }
    }
    Ok(report)
}
