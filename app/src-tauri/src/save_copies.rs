//! A copy of the save's file before the first change of a connection, so that there is something to go back to. It is
//! the save as the game last wrote it, not the game as it stands: what was played since is not in it.
//!
//! What keeps a change from going ahead of the copy is the game's process: `connect` has it refuse every write
//! (`Process::hold_writes`), whichever part of the editor makes it, until the copy is made, or was reported as not made.
//! Two places make it: `copying_first`, before every command but those `NO_WRITES` lists, and the thread that holds what
//! is frozen, before it writes (see `settle`). Connecting and reading the lists again, which give a career its freezes,
//! boosts and stadium names back, make it themselves (see `Connection::copy_first`). A save the game loads later is
//! copied before the first change to it as well.
//!
//! The copies are in a folder of the app's own, with a list of them (`copies.json`), which also keeps the two settings.
//! Only what the list names, and is still as the app wrote it, is ever removed.

use std::fs::File;
use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use fmlibre_core::{LoadedSave, SaveFile, Session};
use serde::{Deserialize, Serialize};
use tauri::ipc::Invoke;
use tauri::{AppHandle, Emitter, Manager, State, Wry};

use crate::{AppState, Connection, Failure, NO_SAVE_FILE, careers, now_ms};

/// Whether the save's file is copied where the user has not chosen.
const ON_BY_DEFAULT: bool = true;

/// How many copies of a career are kept where the user has not chosen, and the most he can choose: a save can take
/// hundreds of megabytes.
const KEPT_BY_DEFAULT: usize = 3;
const MOST_KEPT: usize = 20;

/// The folder of the copies, in the app's data folder.
pub(crate) const FOLDER: &str = "save-copies";

/// The list of the copies in that folder, and the file a copy is written to until it is whole.
const LIST_FILE: &str = "copies.json";
const PART_FILE: &str = "fmlibre-copying.part";

/// The event that tells the window how the copy goes (see `Status`).
const EVENT: &str = "save-copy";

/// How the copying waits for a file the game is writing.
struct Patience {
    /// How long the file must not have been written to before it is taken for whole.
    quiet: Duration,
    /// How long until it is looked at again, and how long in all.
    every: Duration,
    most: Duration,
    /// How long for a file that is not there: the game may be putting a new one in its place.
    gone: Duration,
}

const PATIENCE: Patience = Patience {
    quiet: Duration::from_secs(2),
    every: Duration::from_millis(500),
    most: Duration::from_secs(20),
    gone: Duration::from_secs(3),
};

/// How often the save's file is asked for, a second apart: while the game saves under another name, its path is not
/// there yet.
const ASKS: usize = 3;

/// Why there is no copy of a file that is known.
#[derive(Debug)]
enum CopyError {
    /// The disk is full.
    Full,
    /// Another program holds the file so that it cannot be read.
    Locked,
    /// The file was being written to all the while.
    Busy,
    /// The file is not there.
    Gone,
    /// The system does not let the app read the file or write the copy.
    NotAllowed(std::io::Error),
    Other(std::io::Error),
}

impl From<std::io::Error> for CopyError {
    fn from(err: std::io::Error) -> Self {
        // Windows: ERROR_SHARING_VIOLATION and ERROR_LOCK_VIOLATION, which have no kind of their own.
        let shut = cfg!(windows) && matches!(err.raw_os_error(), Some(32 | 33));
        match err.kind() {
            _ if shut => Self::Locked,
            ErrorKind::StorageFull | ErrorKind::QuotaExceeded => Self::Full,
            ErrorKind::PermissionDenied => Self::NotAllowed(err),
            _ => Self::Other(err),
        }
    }
}

impl CopyError {
    /// What failed at the save's own file: one that is not there is `Gone`.
    fn of_source(err: std::io::Error) -> Self {
        if err.kind() == ErrorKind::NotFound { Self::Gone } else { err.into() }
    }

    /// The word the window tells it by, and what the system said where that is all there is to say.
    fn told(&self) -> (&'static str, Option<String>) {
        match self {
            Self::Full => ("full", None),
            Self::Locked => ("locked", None),
            Self::Busy => ("busy", None),
            Self::Gone => ("gone", None),
            Self::NotAllowed(err) => ("notAllowed", Some(err.to_string())),
            Self::Other(err) => ("other", Some(err.to_string())),
        }
    }
}

/// What tells whether a file has changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Stamp {
    size: u64,
    modified: SystemTime,
}

impl Stamp {
    fn of(path: &Path) -> std::io::Result<Self> {
        let file = std::fs::metadata(path)?;
        Ok(Self { size: file.len(), modified: file.modified()? })
    }

    /// When it was last written to, in milliseconds since 1970: as the list keeps it.
    fn millis(&self) -> u64 {
        self.modified.duration_since(UNIX_EPOCH).map_or(0, |since| since.as_millis() as u64)
    }

    /// Whether nothing was written to it for `quiet`. A time still to come tells nothing, and is let through.
    fn is_quiet(&self, quiet: Duration) -> bool {
        SystemTime::now().duration_since(self.modified).map_or(true, |since| since >= quiet)
    }
}

/// A copy the app made.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Copy {
    /// The key of the career it is of (see `careers::key_of`).
    career: String,
    /// Its name in the folder.
    file: String,
    size: u64,
    /// When the game wrote the save, in milliseconds since 1970: the copy's own time too.
    saved: u64,
    /// When it was made.
    made: u64,
}

impl Copy {
    /// Where it is in `folder`, if it is there and still as the app wrote it: a file of its name that is another's, or
    /// that was changed since, is not the app's to touch.
    fn intact(&self, folder: &Path) -> Option<PathBuf> {
        let plain = Path::new(&self.file).file_name().is_some_and(|name| name == self.file.as_str());
        let path = folder.join(&self.file);
        let is_file = plain && std::fs::symlink_metadata(&path).is_ok_and(|found| found.is_file());
        let stamp = Stamp::of(&path).ok().filter(|_| is_file)?;
        // Some file systems keep times to two seconds.
        (stamp.size == self.size && stamp.millis().abs_diff(self.saved) <= 2000).then_some(path)
    }
}

/// What `copies.json` holds: the settings, none where the user has not chosen, and the copies.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(default)]
struct CopyList {
    on: Option<bool>,
    keep: Option<usize>,
    copies: Vec<Copy>,
}

impl CopyList {
    /// What the file in `folder` holds: nothing where there is none, or it does not read. Copies it no longer names stay
    /// where they are.
    fn read(folder: &Path) -> Self {
        let bytes = std::fs::read(folder.join(LIST_FILE)).ok();
        bytes.and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default()
    }

    /// Writes it whole, through a file beside it.
    fn write(&self, folder: &Path) -> std::io::Result<()> {
        std::fs::create_dir_all(folder)?;
        let path = folder.join(LIST_FILE);
        let part = path.with_extension("json.part");
        std::fs::write(&part, serde_json::to_vec_pretty(self)?)?;
        std::fs::rename(&part, path)
    }

    fn on(&self) -> bool {
        self.on.unwrap_or(ON_BY_DEFAULT)
    }

    fn keep(&self) -> usize {
        self.keep.unwrap_or(KEPT_BY_DEFAULT).clamp(1, MOST_KEPT)
    }

    /// Removes the copies of `career` in `folder` past the newest it keeps. One that is not as the app wrote it, or is
    /// gone, is only forgotten; one that cannot be removed now is tried again the next time.
    fn prune(&mut self, folder: &Path, career: &str) {
        let mut newest: Vec<u64> = self.copies.iter().filter(|copy| copy.career == career).map(|c| c.made).collect();
        newest.sort_unstable_by(|a, b| b.cmp(a));
        let Some(&oldest_kept) = newest.get(self.keep() - 1) else {
            return;
        };
        self.copies.retain(|copy| {
            let over = copy.career == career && copy.made < oldest_kept;
            !over || copy.intact(folder).is_some_and(|path| std::fs::remove_file(path).is_err())
        });
    }
}

/// Copies what `from` holds to `to`, a megabyte at a time, telling `on_piece` after each. How many bytes that was.
fn copy_bytes(from: &mut impl Read, to: &mut impl Write, on_piece: &mut dyn FnMut()) -> std::io::Result<u64> {
    let mut piece = vec![0; 1 << 20];
    let mut copied = 0;
    loop {
        match from.read(&mut piece) {
            Ok(0) => return Ok(copied),
            Ok(read) => {
                to.write_all(&piece[..read])?;
                copied += read as u64;
                on_piece();
            }
            Err(err) if err.kind() == ErrorKind::Interrupted => {}
            Err(err) => return Err(err),
        }
    }
}

/// Copies the file `source` whole to `part`, with its time. `Busy` where it was written to just before or meanwhile.
fn copy_once(source: &Path, part: &Path, quiet: Duration, on_piece: &mut dyn FnMut()) -> Result<Stamp, CopyError> {
    let before = Stamp::of(source).map_err(CopyError::of_source)?;
    if !before.is_quiet(quiet) {
        return Err(CopyError::Busy);
    }
    // Opened so that the game may write to it all the same.
    let from = File::open(source).map_err(CopyError::of_source)?;
    let mut to = File::create(part)?;
    // Takes its room first, so that a disk too full for it is told before it is filled.
    to.set_len(before.size)?;
    // No further than a byte past its size: one that grows as fast as it is read would have no end.
    let copied = copy_bytes(&mut from.take(before.size.saturating_add(1)), &mut to, on_piece)?;
    if copied != before.size || Stamp::of(source).map_err(CopyError::of_source)? != before {
        return Err(CopyError::Busy);
    }
    to.set_modified(before.modified)?;
    // On the disk before it gets its name: after a crash, a file of that name is whole.
    to.sync_all()?;
    Ok(before)
}

/// Copies `source` to `part` (see `copy_once`), again while the game is writing it, for as long as `patience` says.
/// Nothing is left at `part` where that fails.
fn copy_patiently(
    source: &Path,
    part: &Path,
    patience: &Patience,
    on_piece: &mut dyn FnMut(),
) -> Result<Stamp, CopyError> {
    let started = Instant::now();
    loop {
        let err = match copy_once(source, part, patience.quiet, on_piece) {
            Ok(stamp) => return Ok(stamp),
            Err(err) => err,
        };
        let _ = std::fs::remove_file(part);
        let wait = match err {
            CopyError::Busy | CopyError::Locked => patience.most,
            CopyError::Gone => patience.gone,
            _ => return Err(err),
        };
        if started.elapsed() >= wait {
            return Err(err);
        }
        std::thread::sleep(patience.every);
    }
}

/// The first name for a copy of the save `stem` made at `time` that no file in `folder` has.
fn free_name(folder: &Path, stem: &str, time: &str) -> String {
    // Room for the rest of the name within the 255 bytes a file system gives it.
    let mut end = stem.len().min(150);
    while !stem.is_char_boundary(end) {
        end -= 1;
    }
    let stem = stem[..end].trim_end();
    (1..)
        .map(|n| if n == 1 { format!("{stem} (copy {time}).fm") } else { format!("{stem} (copy {time}, {n}).fm") })
        .find(|name| std::fs::symlink_metadata(folder.join(name)).is_err())
        .expect("one is free")
}

/// Copies the save's file `source`, of `career`, into `folder`, and removes the copies past those kept. The name of the
/// copy; the newest one's where the game has not written the save since it was made, so that connecting over and over
/// does not push the older ones out.
fn copy_into(
    folder: &Path,
    source: &Path,
    career: &str,
    (now, time): (u64, &str),
    patience: &Patience,
) -> Result<String, CopyError> {
    std::fs::create_dir_all(folder)?;
    let mut list = CopyList::read(folder);
    let newest = list.copies.iter().filter(|copy| copy.career == career).max_by_key(|copy| copy.made);
    if let Some(newest) = newest
        && Stamp::of(source).is_ok_and(|stamp| (stamp.size, stamp.millis()) == (newest.size, newest.saved))
        && newest.intact(folder).is_some()
    {
        return Ok(newest.file.clone());
    }
    let part = folder.join(PART_FILE);
    let stamp = copy_patiently(source, &part, patience, &mut || {})?;
    let stem = source.file_stem().map(|stem| stem.to_string_lossy().into_owned()).unwrap_or_default();
    let file = free_name(folder, &stem, time);
    if let Err(err) = std::fs::rename(&part, folder.join(&file)) {
        let _ = std::fs::remove_file(&part);
        return Err(err.into());
    }
    let copy = Copy { career: career.to_owned(), file, size: stamp.size, saved: stamp.millis(), made: now };
    list.copies.push(copy.clone());
    // On the list before an older one goes. A list that cannot be written leaves a copy that is never removed.
    if list.write(folder).is_ok() {
        list.prune(folder, career);
        let _ = list.write(folder);
    }
    Ok(copy.file)
}

/// The time on the user's clock, as a file's name can hold it: `2027-01-02 15.04.05`.
#[cfg(windows)]
fn local_time() -> String {
    let mut now = unsafe { std::mem::zeroed::<windows_sys::Win32::Foundation::SYSTEMTIME>() };
    // SAFETY: it only fills in the struct.
    unsafe { windows_sys::Win32::System::SystemInformation::GetLocalTime(&mut now) };
    let (hour, minute, second) = (now.wHour, now.wMinute, now.wSecond);
    format!("{:04}-{:02}-{:02} {hour:02}.{minute:02}.{second:02}", now.wYear, now.wMonth, now.wDay)
}

/// The time on the user's clock, as a file's name can hold it: `2027-01-02 15.04.05`.
#[cfg(target_os = "macos")]
fn local_time() -> String {
    // SAFETY: both calls only fill in the struct they are given.
    let now = unsafe {
        let seconds = libc::time(std::ptr::null_mut());
        let mut now = std::mem::zeroed::<libc::tm>();
        libc::localtime_r(&seconds, &mut now);
        now
    };
    let (year, month, day) = (now.tm_year + 1900, now.tm_mon + 1, now.tm_mday);
    format!("{year:04}-{month:02}-{day:02} {:02}.{:02}.{:02}", now.tm_hour, now.tm_min, now.tm_sec)
}

/// How the copy goes, or went, as the window tells it.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase", tag = "state")]
pub(crate) enum Status {
    Copying,
    Made {
        file: String,
    },
    /// The file is not known.
    NotKnown,
    /// A new game that was not saved yet.
    NotSaved,
    /// A save in the cloud.
    Cloud,
    Failed {
        reason: &'static str,
        detail: Option<String>,
    },
}

/// The save's file, and where the copy of it the game has loaded is; or why there is none to copy.
fn source_of(session: &Session) -> Result<(SaveFile, PathBuf), Status> {
    if std::env::var_os(NO_SAVE_FILE).is_some() {
        return Err(Status::NotKnown);
    }
    for ask in 1..=ASKS {
        let loaded = session.loaded_save();
        if loaded == Some(LoadedSave::NotSaved) {
            return Err(Status::NotSaved);
        }
        if let Some(file) = session.save_file() {
            if file.is_cloud_copy() {
                return Err(Status::Cloud);
            }
            let named = PathBuf::from(file.path_of(loaded.as_ref()));
            let path = if named.is_file() { named } else { PathBuf::from(&file.path) };
            return Ok((file, path));
        }
        if loaded.is_none() || ask == ASKS {
            break;
        }
        std::thread::sleep(Duration::from_secs(1));
    }
    Err(Status::NotKnown)
}

/// The copies the app makes of saves' files.
pub(crate) struct SaveCopies {
    /// Where they are; none when the app has no data folder.
    folder: Option<PathBuf>,
    /// Held while a change waits for its copy: the changes after it wait for the same one.
    settling: Mutex<()>,
    /// Held while the folder is read and written.
    list: Mutex<()>,
    /// How the last copy of this connection went; none before its first change.
    status: Mutex<Option<Status>>,
}

fn locked<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

impl SaveCopies {
    pub(crate) fn new(folder: Option<PathBuf>) -> Self {
        Self { folder, settling: Mutex::default(), list: Mutex::default(), status: Mutex::default() }
    }

    fn read(&self) -> CopyList {
        let _list = locked(&self.list);
        self.folder.as_deref().map(CopyList::read).unwrap_or_default()
    }

    /// Keeps `status`, and tells the window.
    pub(crate) fn tell(&self, app: &AppHandle, status: Option<Status>) {
        *locked(&self.status) = status.clone();
        let _ = app.emit(EVENT, status);
    }

    /// Copies the file of `source` for the career `save` (its key; none where it has no human manager), and tells the
    /// window how it went.
    fn copy(&self, app: &AppHandle, save: Option<&str>, source: Result<(SaveFile, PathBuf), Status>) {
        let status = match source {
            Err(status) => status,
            Ok((file, path)) => {
                self.tell(app, Some(Status::Copying));
                let career = careers::key_of(save.map_or("", careers::managers_of), Some(&file));
                let _list = locked(&self.list);
                let made = match &self.folder {
                    Some(folder) => copy_into(folder, &path, &career, (now_ms(), &local_time()), &PATIENCE),
                    None => Err(CopyError::Other(std::io::Error::other("the app has no data folder"))),
                };
                made.map_or_else(
                    |err| {
                        let (reason, detail) = err.told();
                        Status::Failed { reason, detail }
                    },
                    |file| Status::Made { file },
                )
            }
        };
        self.tell(app, Some(status));
    }
}

/// What a connection knows of the copy of its save (see `Connection::copy_due`).
#[derive(Debug, Clone, Copy, Default)]
pub(crate) struct CopyMark {
    /// How many saves the game had loaded when the copy was settled.
    loads: Option<u64>,
    /// Whether it was let go because the user has copies off.
    off: bool,
}

impl Connection {
    /// Whether the save's file is still to be copied before anything is written: nothing was settled since the app
    /// connected, or the game has loaded a save since. Not where nothing would be written anyway.
    pub(crate) fn copy_due(&mut self) -> bool {
        let process = &self.session.process;
        if let (Some(then), Some(now)) = (self.copied.loads, self.session.loads())
            && then != now
        {
            process.hold_writes();
        }
        process.writes_held() && process.can_write() && self.session.writes_allowed()
    }

    /// Lets the changes go ahead: the copy was made, or was reported as not made, or copies are `off`. `loads` is how
    /// many saves the game had loaded before the file was looked for.
    fn copy_settled(&mut self, loads: Option<u64>, off: bool) {
        self.copied = CopyMark { loads, off };
        self.session.process.release_writes();
    }

    /// Copies the save's file now, if that is due: for what connecting and reading the lists again write.
    pub(crate) fn copy_first(&mut self, app: &AppHandle) {
        if !self.copy_due() {
            return;
        }
        let copies = app.state::<SaveCopies>();
        let loads = self.session.loads();
        let on = copies.read().on();
        if on {
            copies.copy(app, self.save.as_deref(), source_of(&self.session));
        }
        self.copy_settled(loads, !on);
    }

    /// Whether the app is about to write to the game by itself: something is held, and the game has the save it is held
    /// in. After another load, that is the names of stadiums alone (see `hold_stadiums`).
    pub(crate) fn hold_writes_next(&self) -> bool {
        !self.frozen.is_empty()
            && (!self.session.save_changed()
                || !self.frozen.stadiums.is_empty()
                    && self.clubs_seen.same_save == Some(true)
                    && self.clubs_seen.loads == self.session.loads())
    }
}

/// Copies the save's file if that is due and `wanted` says that a change is coming. The connection is not held while
/// the file is looked for and copied, so that the window's questions are answered meanwhile.
pub(crate) fn settle(app: &AppHandle, wanted: impl FnOnce(&Connection) -> bool) {
    let copies = app.state::<SaveCopies>();
    let state = app.state::<AppState>();
    let _settling = locked(&copies.settling);
    let (asked, save, loads, source) = {
        // As for what reads the game beside the connection: reading the lists again waits until the session is let go.
        let _reading = locked(&state.reading);
        let (session, save, loads) = {
            let Ok(mut guard) = state.lock() else {
                return;
            };
            let Some(connection) = guard.as_mut() else {
                return;
            };
            if !connection.copy_due() || !wanted(connection) {
                return;
            }
            let loads = connection.session.loads();
            if !copies.read().on() {
                connection.copy_settled(loads, true);
                return;
            }
            (Arc::clone(&connection.session), connection.save.clone(), loads)
        };
        (Arc::as_ptr(&session) as usize, save, loads, source_of(&session))
    };
    copies.copy(app, save.as_deref(), source);
    if let Ok(mut guard) = state.lock()
        && let Some(connection) = guard.as_mut()
        && Arc::as_ptr(&connection.session) as usize == asked
    {
        connection.copy_settled(loads, false);
    }
}

/// The commands that write nothing to the game, or, for `connect` and `reload`, copy the save's file themselves. Every
/// other command has it copied first: one missing here costs a copy made early, while one that is here and writes has
/// its writes refused until another has made the copy.
#[rustfmt::skip]
const NO_WRITES: &[&str] = &[
    "detect_game", "connect", "current_connection", "allow_editing", "save_changed", "reload", "career", "set_career",
    "kept_lists", "set_favourite", "note_opened", "players_by_uid", "staff_by_uid", "clubs_by_uid", "unfreeze_all",
    "normal_development", "diagnostics", "search_players", "search_staff", "search_clubs", "club_leagues",
    "league_prizes", "club_sponsorships", "club_sale_shares", "competition_substitutes", "competition_rules",
    "squad_lists", "transfer_windows", "player_eligibility", "list_languages", "backroom", "plan_backroom",
    "club_records", "national_status", "search_national_teams", "national_squad", "export_players", "export_staff",
    "export_clubs", "export_changes", "open_export", "show_export", "player_details", "player_progress",
    "squad_progress", "staff_details", "club_details", "list_nations", "frozen_clubs", "frozen_players",
    "development_speeds", "nation_development", "frozen_staff", "frozen_fitness", "frozen_positions", "match_day",
    "next_match", "boosts_over", "edit_fields", "read_values", "change_log", "note_change", "change_marks", "add_mark",
    "remove_mark", "templates", "save_template", "keep_template", "delete_template", "template_text",
    "export_template", "read_template", "plan_template", "clear_history", "plan_mass_edit", "recipes", "plan_recipe",
    "plan_club_move", "room_makers", "plan_arranged_transfer", "season_loan_end", "plan_arranged_loan",
    "pending_moves", "transfer_competitions", "plan_moves", "plan_loan_permanent", "plan_release", "plan_club_swap",
    "plan_staff_move", "plan_staff_release", "club_staff", "plan_club_staff_move", "staff_jobs", "stadium_name",
    "player_names", "staff_names", "homegrown_rules", "club_squads", "scouting_overview", "scouting_suggest",
    "squad_plan", "transfer_plan", "place_plan", "read_squad_limits", "wonderkids", "youth_quality", "player_future",
    "prospects", "attribute_rules", "freezes", "typical_attributes", "watch_lists", "watch_news", "watch_list",
    "create_watch_list", "rename_watch_list", "delete_watch_list", "watch_players", "read_notices",
    "scouting_opportunities", "scouting_similar", "role_fit", "save_scout_report", "youth_intakes", "birth_cities",
    "graphics_info", "club_accent", "club_colours", "can_self_update", "install_update", "restart_app",
    "bridge_status", "set_up_bridge", "remove_bridge", "save_copies", "set_save_copies", "open_save_copies",
];

/// The app's commands, `handler`, with the save's file copied before each that can write to the game (see `settle`): off
/// the window's thread, where the command then runs too.
pub(crate) fn copying_first(
    handler: impl Fn(Invoke<Wry>) -> bool + Send + Sync + 'static,
) -> impl Fn(Invoke<Wry>) -> bool + Send + Sync + 'static {
    let handler = Arc::new(handler);
    move |invoke| {
        if NO_WRITES.contains(&invoke.message.command()) {
            return handler(invoke);
        }
        let handler = Arc::clone(&handler);
        tauri::async_runtime::spawn_blocking(move || {
            let app = invoke.message.webview_ref().app_handle().clone();
            settle(&app, |connection| !connection.session.save_changed());
            let (command, resolver) = (invoke.message.command().to_owned(), invoke.resolver.clone());
            if !handler(invoke) {
                resolver.reject(format!("Command {command} not found"));
            }
        });
        true
    }
}

/// The settings of the copies, and how the last one went.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct CopiesInfo {
    on: bool,
    keep: usize,
    status: Option<Status>,
}

/// Whether the save's file is copied before the first change, how many copies a career keeps, and how the last went.
#[tauri::command(async)]
pub(crate) fn save_copies(copies: State<'_, SaveCopies>) -> CopiesInfo {
    let list = copies.read();
    CopiesInfo { on: list.on(), keep: list.keep(), status: locked(&copies.status).clone() }
}

fn folder_of(copies: &SaveCopies) -> Result<&Path, Failure> {
    copies.folder.as_deref().ok_or_else(|| Failure::new("saveCopy.files", "The app has no data folder."))
}

/// Turns the copies on or off, and sets how many a career keeps; those past it go when the next copy is made. Turned on
/// after a change went ahead without, the next change makes one.
#[tauri::command(async)]
pub(crate) fn set_save_copies(
    copies: State<'_, SaveCopies>,
    state: State<'_, AppState>,
    on: bool,
    keep: usize,
) -> Result<CopiesInfo, Failure> {
    let folder = folder_of(&copies)?;
    {
        let _list = locked(&copies.list);
        let list = CopyList { on: Some(on), keep: Some(keep.clamp(1, MOST_KEPT)), ..CopyList::read(folder) };
        list.write(folder).map_err(|err| Failure::new("saveCopy.files", err.to_string()).with("reason", err))?;
    }
    if on
        && let Some(connection) = state.lock()?.as_mut()
        && std::mem::take(&mut connection.copied.off)
    {
        connection.session.process.hold_writes();
    }
    Ok(save_copies(copies))
}

/// Opens the folder of the copies, made if there is none yet.
#[tauri::command(async)]
pub(crate) fn open_save_copies(copies: State<'_, SaveCopies>) -> Result<(), Failure> {
    let folder = folder_of(&copies)?;
    let failed = |reason: String| Failure::new("export.openFailed", reason.clone()).with("reason", reason);
    std::fs::create_dir_all(folder).map_err(|err| failed(err.to_string()))?;
    tauri_plugin_opener::open_path(folder, None::<&str>).map_err(|err| failed(err.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A folder of a test's own, gone once the test is over, with a save of the game's in it.
    struct Place(PathBuf);

    impl Place {
        fn new(name: &str) -> Self {
            let root = std::env::temp_dir().join(format!("fmlibre-copies-{name}-{}", std::process::id()));
            let _ = std::fs::remove_dir_all(&root);
            std::fs::create_dir_all(root.join("games")).expect("a folder");
            Self(root)
        }

        fn save(&self) -> PathBuf {
            self.0.join("games").join("Lisbon - year 3.fm")
        }

        fn copies(&self) -> PathBuf {
            self.0.join(FOLDER)
        }

        /// Has the game write its save, `day` days after the first.
        fn write(&self, text: &str, day: u64) {
            std::fs::write(self.save(), text).expect("written");
            let file = File::options().write(true).open(self.save()).expect("the save");
            file.set_modified(UNIX_EPOCH + Duration::from_secs(1_700_000_000 + day * 86_400)).expect("its time");
        }

        fn copy(&self, career: &str, now: u64) -> Result<String, CopyError> {
            copy_into(&self.copies(), &self.save(), career, (now, &format!("time {now}")), &HASTY)
        }

        /// The names in the folder of the copies but the list's, in order.
        fn files(&self) -> Vec<String> {
            let entries = std::fs::read_dir(self.copies()).expect("the folder");
            let names = entries.map(|entry| entry.expect("a file").file_name().into_string().expect("a name"));
            let mut names: Vec<String> = names.filter(|name| name != LIST_FILE).collect();
            names.sort();
            names
        }
    }

    impl Drop for Place {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    const HASTY: Patience = Patience {
        quiet: Duration::from_millis(100),
        every: Duration::from_millis(10),
        most: Duration::from_millis(400),
        gone: Duration::from_millis(30),
    };

    #[test]
    fn a_save_is_copied_whole_with_its_time() {
        let place = Place::new("whole");
        let text = "a save ".repeat(400_000);
        place.write(&text, 0);
        let name = place.copy("a", 1).expect("copied");
        assert_eq!(name, "Lisbon - year 3 (copy time 1).fm");
        assert_eq!(place.files(), [name.as_str()]);
        let copy = place.copies().join(&name);
        assert!(std::fs::read(&copy).expect("the copy") == text.as_bytes());
        assert_eq!(Stamp::of(&copy).expect("its stamp").millis(), 1_700_000_000_000);
        assert_eq!(std::fs::read_to_string(place.save()).expect("the save"), text);
    }

    #[test]
    fn a_save_not_written_since_is_not_copied_again() {
        let place = Place::new("again");
        place.write("one", 0);
        let first = place.copy("a", 1).expect("copied");
        assert_eq!(place.copy("a", 2).expect("kept"), first);
        assert_eq!(place.files().len(), 1);
        // Written again, of another career, or with the copy gone, it is.
        place.write("two", 1);
        let second = place.copy("a", 3).expect("copied");
        assert_ne!(place.copy("b", 4).expect("copied"), second);
        std::fs::remove_file(place.copies().join(&second)).expect("removed");
        assert_ne!(place.copy("a", 5).expect("copied"), second);
        assert_eq!(place.files().len(), 3);
    }

    #[test]
    fn the_newest_copies_of_each_career_are_kept_and_nothing_else_is_touched() {
        let place = Place::new("prune");
        place.write("another career's", 0);
        let other = place.copy("b", 1).expect("copied");
        let mine = ["My own.fm", "Lisbon - year 3 (copy mine).fm"];
        for name in mine {
            std::fs::write(place.copies().join(name), "the user's").expect("written");
        }
        for day in 1..=6 {
            place.write(&format!("day {day}"), day);
            place.copy("a", 10 + day).expect("copied");
            if day == 1 {
                // The user puts a file of his own in the place of the first copy: it is no longer the app's.
                std::fs::write(place.copies().join("Lisbon - year 3 (copy time 11).fm"), "changed").expect("written");
            }
        }
        let mut left = vec![other.as_str(), mine[0], mine[1], "Lisbon - year 3 (copy time 11).fm"];
        left.extend(["time 14", "time 15", "time 16"].map(|time| match time {
            "time 14" => "Lisbon - year 3 (copy time 14).fm",
            "time 15" => "Lisbon - year 3 (copy time 15).fm",
            _ => "Lisbon - year 3 (copy time 16).fm",
        }));
        left.sort_unstable();
        assert_eq!(place.files(), left);
        assert!(place.save().is_file());
        // Fewer kept: the next copy takes the rest away.
        let list = CopyList { keep: Some(1), ..CopyList::read(&place.copies()) };
        list.write(&place.copies()).expect("written");
        place.write("day 7", 7);
        place.copy("a", 17).expect("copied");
        assert_eq!(place.files().iter().filter(|name| name.contains("time 1")).count(), 3);
    }

    #[test]
    fn a_list_that_names_a_file_elsewhere_removes_nothing() {
        let place = Place::new("elsewhere");
        place.write("the save", 0);
        let stamp = Stamp::of(&place.save()).expect("its stamp");
        std::fs::create_dir_all(place.copies()).expect("a folder");
        let away =
            |file: String, made| Copy { career: "a".to_owned(), file, size: stamp.size, saved: stamp.millis(), made };
        let save = place.save();
        let mut list = CopyList { keep: Some(1), ..CopyList::default() };
        list.copies = vec![
            away("../games/Lisbon - year 3.fm".to_owned(), 1),
            away(save.to_string_lossy().into_owned(), 2),
            away("..".to_owned(), 3),
            away("none.fm".to_owned(), 4),
        ];
        list.prune(&place.copies(), "a");
        assert_eq!(list.copies.len(), 1);
        assert!(save.is_file());
    }

    #[test]
    fn a_list_that_does_not_read_leaves_the_copies_there() {
        let place = Place::new("unread");
        place.write("one", 0);
        place.copy("a", 1).expect("copied");
        std::fs::write(place.copies().join(LIST_FILE), "{ not a list").expect("written");
        let list = CopyList::read(&place.copies());
        assert_eq!((list.on(), list.keep(), list.copies.len()), (ON_BY_DEFAULT, KEPT_BY_DEFAULT, 0));
        for day in 1..=4 {
            place.write(&format!("day {day}"), day);
            place.copy("a", 1 + day).expect("copied");
        }
        assert_eq!(place.files().len(), 1 + KEPT_BY_DEFAULT);
    }

    #[test]
    fn a_file_being_written_is_waited_for_and_given_up_on_in_the_end() {
        let place = Place::new("busy");
        std::fs::write(place.save(), "just written").expect("written");
        let started = Instant::now();
        place.copy("a", 1).expect("copied once it was quiet");
        assert!(started.elapsed() >= Duration::from_millis(50));
        // Written to while it is copied, every time: no copy, and no part of one.
        place.write("before", 0);
        let part = place.copies().join(PART_FILE);
        let mut writes = 0;
        let mut write = || {
            writes += 1;
            place.write(&"more ".repeat(writes), writes as u64);
        };
        let failed = copy_patiently(&place.save(), &part, &HASTY, &mut write);
        assert!(matches!(failed, Err(CopyError::Busy)), "{failed:?}");
        assert!(writes > 1);
        assert_eq!(place.files().len(), 1);
        // Written to once: the copy is of what it holds then.
        let mut once = true;
        let mut write = || {
            if std::mem::take(&mut once) {
                place.write("the save after", 9);
            }
        };
        copy_patiently(&place.save(), &part, &HASTY, &mut write).expect("copied the second time");
        assert_eq!(std::fs::read_to_string(&part).expect("the copy"), "the save after");
    }

    #[test]
    fn a_missing_save_and_a_folder_that_cannot_be_made_are_told() {
        let place = Place::new("missing");
        assert!(matches!(place.copy("a", 1), Err(CopyError::Gone)));
        assert!(place.files().is_empty());
        place.write("the save", 0);
        let _ = std::fs::remove_dir_all(place.copies());
        std::fs::write(place.copies(), "a file where the folder would be").expect("written");
        assert!(place.copy("a", 1).is_err());
        assert!(place.save().is_file());
    }

    #[cfg(windows)]
    #[test]
    fn a_save_another_program_shuts_is_told_as_locked() {
        use std::os::windows::fs::OpenOptionsExt;
        let place = Place::new("locked");
        place.write("the save", 0);
        let held = File::options().read(true).share_mode(0).open(place.save()).expect("held");
        assert!(matches!(place.copy("a", 1), Err(CopyError::Locked)));
        assert!(place.files().is_empty());
        drop(held);
        place.copy("a", 2).expect("copied once it is let go");
    }

    #[test]
    fn a_full_disk_is_told_as_one() {
        struct FullDisk;
        impl Write for FullDisk {
            fn write(&mut self, _: &[u8]) -> std::io::Result<usize> {
                Err(ErrorKind::StorageFull.into())
            }
            fn flush(&mut self) -> std::io::Result<()> {
                Ok(())
            }
        }
        let err = copy_bytes(&mut &b"a save"[..], &mut FullDisk, &mut || {}).expect_err("no room");
        assert_eq!(CopyError::from(err).told(), ("full", None));
        // As the system tells it: ERROR_DISK_FULL, ENOSPC.
        let code = if cfg!(windows) { 112 } else { 28 };
        assert_eq!(CopyError::from(std::io::Error::from_raw_os_error(code)).told().0, "full");
    }

    #[test]
    fn a_long_name_is_cut_between_letters() {
        let place = Place::new("long");
        let name = free_name(&place.0, &"ş".repeat(200), &local_time());
        assert!(name.len() < 200 && name.starts_with("şş") && name.ends_with(").fm"), "{name}");
    }

    /// Each command `NO_WRITES` names is one of the app's: a misspelt one would copy the save without need. And none of
    /// those that write is there.
    #[test]
    fn the_commands_that_write_nothing_are_commands() {
        let source = include_str!("lib.rs");
        let list = source.split("generate_handler![").nth(1).and_then(|rest| rest.split(']').next()).expect("a list");
        let commands: Vec<&str> =
            list.split(',').map(|name| name.trim().rsplit("::").next().expect("a name")).collect();
        for name in NO_WRITES {
            assert!(commands.contains(name), "{name} is no command");
        }
        for name in ["apply_edits", "apply_mass_edit", "move_player", "undo_change", "undo_batch", "turn_on_career"] {
            assert!(commands.contains(&name) && !NO_WRITES.contains(&name), "{name} writes");
        }
    }
}
