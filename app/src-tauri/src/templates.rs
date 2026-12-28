//! The user's templates (see [`fmlibre_core::Template`]): kept in the app's data folder, shared as text or as a file,
//! worked out for one player, member of staff or club, or for everyone a search selects, shown, and written as one
//! batch that `undo_batch` takes back. The recipes the app comes with are templates too and go the same way, and so
//! does a mass edit, which is a template without a name.

use std::collections::HashSet;
use std::path::Path;

use fmlibre_core::{
    Entity, FmDate, Kept, Kind, LeftOut, MOST_STEPS, MassPlan, Planned, Recipe, Skipped, Step, Subject, Template,
    TemplateChange, TemplatePlan, Unmet,
};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{
    AppState, Connection, DataFolders, ExportReport, ExportsFolder, Failure, Filters, LoggedChange, MassFailure,
    MassReport, export_failure, new_export_file, not_connected, not_found,
};

/// The file in the app's data folder that keeps the templates (see `Templates`), and the one versions before templates
/// had steps kept them in: read while this one is not there, and left as it is for those versions.
pub(crate) const TEMPLATES_FILE: &str = "templates-2.json";
const EARLIER_FILE: &str = "templates.json";

/// The most templates kept, and the longest name one is given, in characters.
const MOST_TEMPLATES: usize = 50;
const LONGEST_NAME: usize = 50;

/// Most players, staff or clubs one mass edit may change.
const MASS_LIMIT: usize = 10_000;

/// Most rows of a kind a mass edit's preview lists; the counts cover all of them.
const PREVIEW_ROWS: usize = 500;

/// The templates, as the file keeps them, in the order they were saved.
#[derive(Debug, Default, Serialize, Deserialize)]
struct Templates {
    #[serde(default)]
    templates: Vec<Entry>,
}

/// One of them. What this version cannot read, such as a step of a later one, stays in the file as it is.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(untagged)]
enum Entry {
    Read(Box<Template>),
    Unread(serde_json::Value),
}

/// Why the templates' file could not be read or written.
fn no_file(reason: impl std::fmt::Display) -> Failure {
    Failure::new("template.files", format!("The templates could not be read or saved: {reason}")).with("reason", reason)
}

impl Templates {
    /// What the file at `path` holds, or the one before it while it is not there: nothing when neither is. One that is
    /// no list of templates (cut short, or changed by hand) is put aside under another name for an empty one, as the
    /// next save would write over it. Refused where a file that is there cannot be read.
    fn read(path: Option<&Path>) -> Result<Self, Failure> {
        let Some(path) = path else { return Ok(Self::default()) };
        let held = |path: &Path| match std::fs::read(path) {
            Ok(bytes) => Ok(Some(bytes)),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(None),
            Err(err) => Err(no_file(err)),
        };
        if let Some(bytes) = held(path)? {
            if let Ok(read) = serde_json::from_slice(&bytes) {
                return Ok(read);
            }
            let aside = path.with_extension("unreadable.json");
            std::fs::rename(path, aside).map_err(no_file)?;
            let none = Self::default();
            none.write(Some(path))?;
            return Ok(none);
        }
        let earlier = held(&path.with_file_name(EARLIER_FILE))?;
        Ok(earlier.and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default())
    }

    /// Writes it whole to `path`, through a file beside it.
    fn write(&self, path: Option<&Path>) -> Result<(), Failure> {
        let path = path.ok_or_else(|| no_file("The app has no data folder."))?;
        if let Some(folder) = path.parent() {
            std::fs::create_dir_all(folder).map_err(no_file)?;
        }
        let part = path.with_extension("json.part");
        let bytes = serde_json::to_vec_pretty(self).map_err(no_file)?;
        std::fs::write(&part, bytes).map_err(no_file)?;
        std::fs::rename(&part, path).map_err(no_file)
    }

    /// Those this version reads.
    fn all(self) -> Vec<Template> {
        let read = self.templates.into_iter().filter_map(|entry| match entry {
            Entry::Read(template) => Some(*template),
            Entry::Unread(_) => None,
        });
        read.collect()
    }

    /// The place of the template called `name`, case aside.
    fn place(&self, name: &str) -> Option<usize> {
        let name = name.to_lowercase();
        self.templates.iter().position(|entry| matches!(entry, Entry::Read(kept) if kept.name.to_lowercase() == name))
    }

    /// Keeps `template`, in place of the one that has its name already (case aside). Refused once `MOST_TEMPLATES`
    /// are kept and the name is a new one.
    fn keep(&mut self, template: Template) -> Result<(), Failure> {
        match self.place(&template.name) {
            Some(place) => self.templates[place] = Entry::Read(Box::new(template)),
            None if self.templates.len() >= MOST_TEMPLATES => {
                return Err(Failure::new("template.full", "No more templates can be kept: delete one first."));
            }
            None => self.templates.push(Entry::Read(Box::new(template))),
        }
        Ok(())
    }

    /// Keeps `template` as an edit of the one called `instead_of`, or as a new one without that. Refused where another
    /// has its name already.
    fn change(&mut self, template: Template, instead_of: Option<&str>) -> Result<(), Failure> {
        let edited = instead_of.and_then(|name| self.place(name));
        if self.place(&template.name).is_some_and(|taken| Some(taken) != edited) {
            let failure =
                Failure::new("template.taken", format!("There is a template called {} already.", template.name));
            return Err(failure.with("name", &template.name));
        }
        match edited {
            Some(place) => {
                self.templates[place] = Entry::Read(Box::new(template));
                Ok(())
            }
            None => self.keep(template),
        }
    }

    fn delete(&mut self, name: &str) {
        self.templates.retain(|entry| !matches!(entry, Entry::Read(kept) if kept.name == name));
    }
}

/// A name for a template: `name` without what no line of text holds, and no longer than one is.
fn clean_name(name: &str) -> Result<String, Failure> {
    let name: String = name.trim().chars().filter(|c| !c.is_control()).take(LONGEST_NAME).collect();
    match name.trim() {
        "" => Err(Failure::new("template.name", "A template needs a name.")),
        name => Ok(name.to_owned()),
    }
}

/// The name of the file a template called `name` is exported to, without its extension: letters, digits and dashes.
fn file_stem(name: &str) -> String {
    let plain: String = name.chars().map(|c| if c.is_alphanumeric() { c } else { '-' }).collect();
    let words: Vec<&str> = plain.split('-').filter(|word| !word.is_empty()).collect();
    if words.is_empty() { "template".to_owned() } else { format!("template-{}", words.join("-")) }
}

/// A mass edit that was worked out and shown, waiting to be applied as it was shown.
pub(crate) struct PendingMass {
    id: u32,
    entity: Entity,
    planned: Vec<Planned>,
    /// The players it heals and those it keeps from retiring. Each is worked out again when it is written: it changes
    /// the game's own lists, and with them what the next one finds there.
    heals: Vec<u32>,
    keeps_playing: Vec<u32>,
}

/// A template that was worked out for one and shown, waiting to be applied as it was shown.
pub(crate) struct PendingTemplate {
    id: u32,
    plan: TemplatePlan,
}

/// What a mass edit would do to everyone a search and its filters select, and who its conditions are for.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MassPreview {
    /// What `apply_mass_edit` takes to write exactly these changes.
    id: u32,
    /// How many players, staff or clubs the search and filters selected.
    targets: usize,
    /// How many of them meet the template's conditions.
    matching: usize,
    /// How many of those already are as the edit would make them.
    unchanged: usize,
    /// How many changes it makes, in all: values, players healed and players kept from retiring.
    changes: usize,
    /// The first values that change.
    rows: Vec<Planned>,
    /// How many players it heals, and the first of them.
    heal_count: usize,
    heals: Vec<HealRow>,
    /// How many players it keeps from retiring, and the first of them.
    keep_playing_count: usize,
    keeps_playing: Vec<KeepRow>,
    /// How many values are left alone, and the first of them with the reason.
    skipped_count: usize,
    skipped: Vec<Skipped>,
    /// Why it heals nobody, or keeps nobody from retiring, where the editor cannot do it in this game at all.
    left: Vec<LeftOut>,
}

/// A player a mass edit heals, and of how many injuries.
#[derive(Serialize)]
struct HealRow {
    uid: u32,
    name: String,
    injuries: usize,
}

/// A player a mass edit keeps from retiring, and the day the game planned, where it had planned one.
#[derive(Serialize)]
struct KeepRow {
    uid: u32,
    name: String,
    retires: Option<FmDate>,
}

/// What a template would do to one player, member of staff or club: every value that changes, from what to what, the
/// values that stay because they are as good already, the ones left alone and why, and the steps on the game's own
/// lists (healing, keeping him from retiring) with the ones that have nothing to do. For someone who does not meet its
/// conditions, only which.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TemplatePreview {
    /// What `apply_template` takes to write exactly these changes.
    id: u32,
    entity: Entity,
    uid: u32,
    name: String,
    unmet: Vec<Unmet>,
    /// How many changes Apply logs: one for each value, and one for each step on the game's lists.
    changes: usize,
    rows: Vec<Planned>,
    kept: Vec<Kept>,
    skipped: Vec<Skipped>,
    /// How many injuries it heals, where it heals any.
    heals: Option<usize>,
    /// Where it keeps him from retiring: what the game had planned.
    keeps_playing: Option<KeepsPlaying>,
    left: Vec<LeftOut>,
}

/// Keeping a player from retiring as a template's step: the day the game planned him to retire on, none where it had
/// planned nothing and he only gets the trait "Will play football as long as possible".
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct KeepsPlaying {
    retires: Option<FmDate>,
}

impl Connection {
    /// A template called `name` of the values the changes `ids` wrote: for each field the value of the newest of
    /// them, in the order the fields were first changed. The changes are of one kind of thing (players, or staff, or
    /// clubs), each a value written to a field the editor still writes, which is no pointer to an object of this
    /// save. Refused otherwise, and without a name or a change.
    fn template_of(&self, name: &str, ids: &[usize]) -> Result<Template, Failure> {
        let name = clean_name(name)?;
        let mut picked: Vec<&LoggedChange> = self.log.iter().filter(|logged| ids.contains(&logged.id)).collect();
        picked.sort_by_key(|logged| logged.id);
        let Some(entity) = picked.first().map(|logged| logged.change.entity) else {
            return Err(Failure::new("template.empty", "Pick the changes the template is made of."));
        };
        let templated = matches!(entity, Entity::Player | Entity::Staff | Entity::Club);
        let mut values: Vec<(&str, TemplateChange)> = Vec::new();
        for logged in picked {
            let change = &logged.change;
            let plain =
                if logged.earlier { logged.recall.is_none() && logged.undo.is_none() } else { logged.undo.is_none() };
            let field =
                self.session.field(change.entity, &change.field).ok().filter(|field| field.kind != Kind::Pointer);
            let Some(field) = field.filter(|_| templated && change.entity == entity && plain) else {
                let failure = Failure::new(
                    "template.mixed",
                    "A template takes values written to fields of one kind of thing: players, staff or clubs.",
                );
                return Err(failure.with("field", &change.field));
            };
            // As the game shows it, where that says it exactly: an attribute is stored on a finer scale.
            let shown = field.scale.shown(change.new);
            let exact = field.scale.stored(shown) == change.new;
            let value = if exact { TemplateChange::Set(shown) } else { TemplateChange::Stored(change.new) };
            match values.iter_mut().find(|(key, _)| *key == change.field) {
                Some((_, earlier)) => *earlier = value,
                None => values.push((&change.field, value)),
            }
        }
        values.truncate(MOST_STEPS);
        let steps = values.into_iter().map(|(field, value)| Step::field(field, value)).collect();
        Ok(Template { name, entity, only: Vec::new(), keep_better: false, steps })
    }

    /// The player, member of staff or club with `uid`, for a template.
    fn subject(&self, entity: Entity, uid: u32) -> Result<Subject<'_>, Failure> {
        let found = match entity {
            Entity::Player => self.players.get(uid).map(Subject::Player),
            Entity::Staff => self.staff.get(uid).map(Subject::Staff),
            Entity::Club => self.clubs.get(uid).map(Subject::Club),
            // A template is for one of those three.
            Entity::NationalTeam | Entity::Competition => None,
        };
        found.ok_or_else(|| not_found(entity, uid))
    }

    /// Everyone `query` and the entity's filter select; with `uids`, only those of them with these UIDs (the rows
    /// picked or in view in the list).
    fn select(&mut self, entity: Entity, query: &str, filters: Filters, uids: Option<&[u32]>) -> Vec<Subject<'_>> {
        let wanted: Option<HashSet<u32>> = uids.map(|uids| uids.iter().copied().collect());
        let wanted = |uid: u32| wanted.as_ref().is_none_or(|wanted| wanted.contains(&uid));
        match entity {
            Entity::Player => {
                let mut filter = filters.player_filter.unwrap_or_default();
                self.prepare_player_filter(&mut filter);
                let hits = self.players.search(query).into_iter();
                hits.filter(|p| wanted(p.uid) && filter.matches(p)).map(Subject::Player).collect()
            }
            Entity::Staff => {
                let filter = filters.staff_filter.unwrap_or_default();
                let hits = self.staff.search(query).into_iter();
                hits.filter(|s| wanted(s.uid) && filter.matches(s)).map(Subject::Staff).collect()
            }
            Entity::Club => {
                let mut filter = filters.club_filter.unwrap_or_default();
                self.prepare_club_filter(&mut filter);
                let hits = self.clubs.search(query).into_iter();
                hits.filter(|c| wanted(c.uid) && filter.matches(c)).map(Subject::Club).collect()
            }
            // National teams have no mass edit: the reputation of one team at a time. Nor have competitions: their
            // squad rules are changed one competition at a time (see `set_competition_rules`).
            Entity::NationalTeam | Entity::Competition => Vec::new(),
        }
    }

    /// Works out `template` for `uid`, from the values the game holds now, and keeps the plan for `apply_template`.
    fn preview_template(&mut self, template: &Template, uid: u32) -> Result<TemplatePreview, Failure> {
        template.check(&self.session.fields(template.entity))?;
        let subject = self.subject(template.entity, uid)?;
        let ready = self.session.ready_template(template)?;
        let mut plan = self.session.plan_template(&ready, subject)?;
        self.plan_within_limits(plan.entity, &mut plan.planned)?;
        let id = self.fresh_id();
        let preview = TemplatePreview {
            id,
            entity: plan.entity,
            uid: plan.uid,
            name: plan.name.clone(),
            unmet: plan.unmet.clone(),
            changes: plan.changes(),
            rows: plan.planned.clone(),
            kept: plan.kept.clone(),
            skipped: plan.skipped.clone(),
            heals: plan.heal.as_ref().map(|heal| heal.injuries),
            keeps_playing: plan.retirement.as_ref().map(|retirement| KeepsPlaying { retires: retirement.date }),
            left: plan.left.clone(),
        };
        self.template = Some(PendingTemplate { id, plan });
        Ok(preview)
    }

    /// Heals the player `uid` and keeps him from retiring, as asked, each logged in the batch `batch`: how many of the
    /// two were written, and what kept the others from it. Worked out here and now, so that the lists the game keeps
    /// are taken as the write before left them.
    fn change_lists(&mut self, uid: u32, heal: bool, keep_playing: bool, batch: u32) -> (usize, Vec<MassFailure>) {
        let Some(player) = self.players.get(uid).cloned() else {
            return (0, Vec::new());
        };
        let (mut applied, mut failed) = (0, Vec::new());
        let mut fail = |field: &str, error: Failure| {
            failed.push(MassFailure { uid, name: player.name.clone(), field: field.to_owned(), error });
        };
        if heal {
            match self.session.plan_heal(&player).and_then(|plan| self.session.apply_heal(&plan)) {
                Ok(done) => {
                    self.log_heal(done, Some(batch));
                    applied += 1;
                }
                Err(err) => fail("injuries", err.into()),
            }
        }
        if keep_playing {
            match self.session.plan_keep_playing(&player).and_then(|plan| self.session.apply_retirement(&plan)) {
                Ok(done) => {
                    self.log_retirement(done, Some(batch));
                    applied += 1;
                }
                Err(err) => fail("retirement", err.into()),
            }
        }
        (applied, failed)
    }
}

/// The recipes there are, in the order to offer them: each one's key and its template.
#[tauri::command(async)]
pub(crate) fn recipes() -> &'static [Recipe] {
    fmlibre_core::recipes()
}

/// The templates kept, those for `entity` when one is given.
#[tauri::command(async)]
pub(crate) fn templates(folders: State<'_, DataFolders>, entity: Option<Entity>) -> Result<Vec<Template>, Failure> {
    let kept = Templates::read(folders.templates.as_deref())?.all();
    Ok(kept.into_iter().filter(|template| entity.is_none_or(|entity| template.entity == entity)).collect())
}

/// Keeps the values the changes `ids` wrote as a template called `name` (see `Connection::template_of`), which no
/// other may be called already; the templates as they are then.
#[tauri::command(async)]
pub(crate) fn save_template(
    state: State<'_, AppState>,
    folders: State<'_, DataFolders>,
    name: String,
    ids: Vec<usize>,
) -> Result<Vec<Template>, Failure> {
    let guard = state.lock()?;
    let connection = guard.as_ref().ok_or_else(not_connected)?;
    let template = connection.template_of(&name, &ids)?;
    template.check(&connection.session.fields(template.entity))?;
    let mut kept = Templates::read(folders.templates.as_deref())?;
    kept.change(template, None)?;
    kept.write(folders.templates.as_deref())?;
    Ok(kept.all())
}

/// Keeps `template`, as an edit of the one called `instead_of` or as a new one, once each of its steps does something
/// its field takes; the templates as they are then.
#[tauri::command(async)]
pub(crate) fn keep_template(
    state: State<'_, AppState>,
    folders: State<'_, DataFolders>,
    mut template: Template,
    instead_of: Option<String>,
) -> Result<Vec<Template>, Failure> {
    let guard = state.lock()?;
    let connection = guard.as_ref().ok_or_else(not_connected)?;
    template.name = clean_name(&template.name)?;
    template.check(&connection.session.fields(template.entity))?;
    let mut kept = Templates::read(folders.templates.as_deref())?;
    kept.change(template, instead_of.as_deref())?;
    kept.write(folders.templates.as_deref())?;
    Ok(kept.all())
}

/// Deletes the template called `name`; the templates as they are then.
#[tauri::command(async)]
pub(crate) fn delete_template(folders: State<'_, DataFolders>, name: String) -> Result<Vec<Template>, Failure> {
    let mut kept = Templates::read(folders.templates.as_deref())?;
    kept.delete(&name);
    kept.write(folders.templates.as_deref())?;
    Ok(kept.all())
}

/// The template called `name` as the text to share it as.
#[tauri::command(async)]
pub(crate) fn template_text(folders: State<'_, DataFolders>, name: String) -> Result<String, Failure> {
    Ok(kept_template(&folders, &name)?.to_text())
}

/// Writes the template called `name` to a file of its own in the exports folder, to share.
#[tauri::command(async)]
pub(crate) fn export_template(
    folders: State<'_, DataFolders>,
    exports: State<'_, ExportsFolder>,
    name: String,
) -> Result<ExportReport, Failure> {
    let template = kept_template(&folders, &name)?;
    let folder = exports.0.clone();
    let folder = folder.ok_or_else(|| Failure::new("export.noFolder", "There is no folder to export to."))?;
    let failed = |err: std::io::Error| export_failure(&folder, err);
    std::fs::create_dir_all(&folder).map_err(failed)?;
    let (path, mut file) = new_export_file(&folder, &file_stem(&name), None, "json").map_err(failed)?;
    std::io::Write::write_all(&mut file, template.to_text().as_bytes()).map_err(failed)?;
    let file = path.file_name().map(|name| name.to_string_lossy().into_owned()).unwrap_or_default();
    Ok(ExportReport { path, file, folder, count: template.steps.len(), skipped: 0 })
}

/// The template in `text`, a file or a message someone shared, checked as `keep_template` checks one. Nothing is kept
/// yet: the window shows it first.
#[tauri::command(async)]
pub(crate) fn read_template(state: State<'_, AppState>, text: String) -> Result<Template, Failure> {
    let guard = state.lock()?;
    let connection = guard.as_ref().ok_or_else(not_connected)?;
    let mut template = Template::from_text(&text)?;
    // One without a name gets one in the window.
    template.name = clean_name(&template.name).unwrap_or_default();
    template.check(&connection.session.fields(template.entity))?;
    Ok(template)
}

/// The template called `name` among those kept.
fn kept_template(folders: &DataFolders, name: &str) -> Result<Template, Failure> {
    let kept = Templates::read(folders.templates.as_deref())?.all();
    let found = kept.into_iter().find(|template| template.name == name);
    found.ok_or_else(|| Failure::new("template.none", format!("No template called {name}.")).with("name", name))
}

/// Works out the recipe `recipe` for the player or the club `uid`, as the recipe is for one or the other, from the
/// values the game holds now. Nothing is written; the plan waits for `apply_template` with the preview's id.
#[tauri::command(async)]
pub(crate) fn plan_recipe(state: State<'_, AppState>, recipe: String, uid: u32) -> Result<TemplatePreview, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    connection.preview_template(fmlibre_core::recipe_template(&recipe)?, uid)
}

/// Works out the template called `name` for the player, member of staff or club `uid`, like `plan_recipe`.
#[tauri::command(async)]
pub(crate) fn plan_template(
    state: State<'_, AppState>,
    folders: State<'_, DataFolders>,
    name: String,
    uid: u32,
) -> Result<TemplatePreview, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    connection.preview_template(&kept_template(&folders, &name)?, uid)
}

/// Writes the recipe or template previewed as `id`, exactly as it was shown: each value only while the game still holds
/// the one it was planned from, and each step on the game's lists only while they are as the plan found them.
/// Everything is logged as one batch, which `undo_batch` takes back.
#[tauri::command(async)]
pub(crate) fn apply_template(state: State<'_, AppState>, id: u32) -> Result<MassReport, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    let plan = match connection.template.take() {
        Some(pending) if pending.id == id => pending.plan,
        other => {
            connection.template = other;
            return Err(Failure::new("recipe.outOfDate", "This preview is out of date. Open the recipe again."));
        }
    };
    let batch = connection.fresh_id();
    // The steps on the game's lists first: keeping him from retiring writes two of his traits, and only over what the
    // plan found.
    let (mut applied, mut failed) = (0, Vec::new());
    let mut fail = |field: &str, error: Failure| {
        failed.push(MassFailure { uid: plan.uid, name: plan.name.clone(), field: field.to_owned(), error });
    };
    if let Some(heal) = &plan.heal {
        match connection.session.apply_heal(heal) {
            Ok(done) => {
                connection.log_heal(done, Some(batch));
                applied += 1;
            }
            Err(err) => fail("injuries", err.into()),
        }
    }
    if let Some(retirement) = &plan.retirement {
        match connection.session.apply_retirement(retirement) {
            Ok(done) => {
                connection.log_retirement(done, Some(batch));
                applied += 1;
            }
            Err(err) => fail("retirement", err.into()),
        }
    }
    let mut report = connection.write_planned(plan.entity, plan.planned, batch);
    report.applied += applied;
    failed.append(&mut report.failed);
    report.failed = failed;
    Ok(report)
}

/// Works out a mass edit: `template` for every player, member of staff or club that `query` and the filter of its kind
/// of thing select and its conditions are for, from the values the game holds now; with `uids`, only for those of them
/// with these UIDs. Nothing is written; the plan waits for `apply_mass_edit` with the preview's id.
#[tauri::command(async)]
pub(crate) fn plan_mass_edit(
    state: State<'_, AppState>,
    query: String,
    filters: Filters,
    template: Template,
    uids: Option<Vec<u32>>,
) -> Result<MassPreview, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    let entity = template.entity;
    template.check(&connection.session.fields(entity))?;
    let session = connection.session.clone();
    let ready = session.ready_template(&template)?;
    let selected = connection.select(entity, &query, filters, uids.as_deref());
    let targets = selected.len();
    // Those his age rules out are not read, nor counted for the limit.
    let selected: Vec<Subject<'_>> = selected.into_iter().filter(|subject| ready.may_be_for(subject)).collect();
    if selected.len() > MASS_LIMIT {
        let count = selected.len();
        let message =
            format!("{count} match. Narrow the search or the filters to {MASS_LIMIT} or fewer for a mass edit.");
        return Err(Failure::new("mass.tooMany", message).with("count", count).with("limit", MASS_LIMIT));
    }
    let plan = session.plan_template_for(&ready, selected.into_iter())?;
    let MassPlan { matching, mut planned, skipped, unchanged, heals, keeps_playing, left } = plan;
    let unchanged = unchanged + connection.plan_within_limits(entity, &mut planned)?;
    let id = connection.fresh_id();
    let preview = MassPreview {
        id,
        targets,
        matching,
        unchanged,
        changes: planned.len() + heals.len() + keeps_playing.len(),
        rows: planned.iter().take(PREVIEW_ROWS).cloned().collect(),
        heal_count: heals.len(),
        heals: heals
            .iter()
            .take(PREVIEW_ROWS)
            .map(|(uid, name, injuries)| HealRow { uid: *uid, name: name.clone(), injuries: *injuries })
            .collect(),
        keep_playing_count: keeps_playing.len(),
        keeps_playing: keeps_playing
            .iter()
            .take(PREVIEW_ROWS)
            .map(|(uid, name, retires)| KeepRow { uid: *uid, name: name.clone(), retires: *retires })
            .collect(),
        skipped_count: skipped.len(),
        skipped: skipped.into_iter().take(PREVIEW_ROWS).collect(),
        left,
    };
    connection.mass = Some(PendingMass {
        id,
        entity,
        planned,
        heals: heals.into_iter().map(|(uid, ..)| uid).collect(),
        keeps_playing: keeps_playing.into_iter().map(|(uid, ..)| uid).collect(),
    });
    Ok(preview)
}

/// Writes the mass edit previewed as `id`, exactly as it was shown: each value only while the game still holds the one
/// it was planned from. The changes are logged as one batch.
#[tauri::command(async)]
pub(crate) fn apply_mass_edit(state: State<'_, AppState>, id: u32) -> Result<MassReport, Failure> {
    let mut guard = state.lock()?;
    let connection = guard.as_mut().ok_or_else(not_connected)?;
    let pending = match connection.mass.take() {
        Some(pending) if pending.id == id => pending,
        other => {
            connection.mass = other;
            return Err(Failure::new("mass.outOfDate", "This preview is out of date. Preview the mass edit again."));
        }
    };
    let batch = connection.fresh_id();
    let (mut applied, mut failed) = (0, Vec::new());
    // The game's own lists first, as `apply_template` does.
    let steps = pending.heals.iter().map(|&uid| (uid, true, false));
    for (uid, heal, keep) in steps.chain(pending.keeps_playing.iter().map(|&uid| (uid, false, true))) {
        let (done, mut refused) = connection.change_lists(uid, heal, keep, batch);
        applied += done;
        failed.append(&mut refused);
    }
    let mut report = connection.write_planned(pending.entity, pending.planned, batch);
    report.applied += applied;
    failed.append(&mut report.failed);
    report.failed = failed;
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tests::test_folder;

    fn template(name: &str, value: i64) -> Template {
        let steps = vec![Step::field("attribute.pace", TemplateChange::Set(value))];
        Template { name: name.to_owned(), entity: Entity::Player, only: Vec::new(), keep_better: false, steps }
    }

    #[test]
    fn templates_are_kept_by_name_and_read_back() {
        let folder = test_folder("templates");
        let path = folder.join(TEMPLATES_FILE);
        let mut kept = Templates::read(Some(&path)).expect("read");
        assert!(kept.templates.is_empty());
        kept.keep(template("Quick winger", 16)).expect("kept");
        kept.keep(template("Target man", 8)).expect("kept");
        // The same name, case aside, takes the place of the one kept.
        kept.keep(template("quick winger", 19)).expect("kept");
        kept.write(Some(&path)).expect("written");
        let read = || Templates::read(Some(&path)).expect("read").all();
        assert_eq!(read(), [template("quick winger", 19), template("Target man", 8)]);
        // A file that is no list of them is put aside, not written over.
        std::fs::write(&path, r#"{ "templates": [{ "name": "Quick"#).expect("written");
        assert!(read().is_empty());
        let aside = std::fs::read_to_string(folder.join("templates-2.unreadable.json")).expect("put aside");
        assert!(aside.contains("Quick"));
        // No more than the app keeps, but a name that is kept can still be replaced.
        let mut full = Templates::default();
        for number in 0..MOST_TEMPLATES {
            full.keep(template(&format!("t{number}"), 1)).expect("kept");
        }
        assert!(full.keep(template("one more", 1)).is_err());
        assert!(full.keep(template("T0", 2)).is_ok());
        let _ = std::fs::remove_dir_all(folder);
    }

    #[test]
    fn an_edited_template_keeps_its_place_and_takes_no_other_s_name() {
        let mut kept = Templates::default();
        for name in ["One", "Two", "Three"] {
            kept.keep(template(name, 10)).expect("kept");
        }
        kept.change(template("Second", 12), Some("Two")).expect("renamed");
        kept.change(template("THREE", 13), Some("Three")).expect("its own name, in capitals");
        kept.change(template("Four", 14), None).expect("a new one");
        let code = |result: Result<(), Failure>| result.expect_err("refused").code;
        assert_eq!(code(kept.change(template("one", 1), Some("Second"))), "template.taken");
        assert_eq!(code(kept.change(template("One", 1), None)), "template.taken");
        kept.delete("One");
        let names: Vec<String> = kept.all().into_iter().map(|template| template.name).collect();
        assert_eq!(names, ["Second", "THREE", "Four"]);
    }

    #[test]
    fn the_file_before_is_read_until_there_is_a_new_one() {
        let folder = test_folder("templates-earlier");
        let earlier = r#"{ "templates": [{ "name": "Mine", "entity": "player", "values": [
            { "field": "attribute.pace", "value": 77 }] }] }"#;
        std::fs::create_dir_all(&folder).expect("a folder");
        std::fs::write(folder.join(EARLIER_FILE), earlier).expect("written");
        let path = folder.join(TEMPLATES_FILE);
        let mut kept = Templates::read(Some(&path)).expect("read");
        let mine =
            Template { steps: vec![Step::field("attribute.pace", TemplateChange::Stored(77))], ..template("Mine", 0) };
        assert_eq!(kept.templates, [Entry::Read(Box::new(mine))]);
        kept.delete("Mine");
        kept.write(Some(&path)).expect("written");
        // The new file holds none now, and the one before is as it was.
        assert!(Templates::read(Some(&path)).expect("read").templates.is_empty());
        assert_eq!(std::fs::read_to_string(folder.join(EARLIER_FILE)).expect("read"), earlier);
        // Nor does it come back for a new one that cannot be read, whose place an empty one takes.
        std::fs::write(&path, "{").expect("written");
        for _ in 0..2 {
            assert!(Templates::read(Some(&path)).expect("read").templates.is_empty());
        }
        let _ = std::fs::remove_dir_all(folder);
    }

    #[test]
    fn what_a_later_version_wrote_stays_in_the_file() {
        let folder = test_folder("templates-later");
        std::fs::create_dir_all(&folder).expect("a folder");
        let path = folder.join(TEMPLATES_FILE);
        let later = r#"{ "templates": [
            { "name": "New", "entity": "player", "steps": [{ "do": "teleport" }] },
            { "name": "Old", "entity": "player", "steps": [{ "field": "attribute.pace", "set": 12 }] }] }"#;
        std::fs::write(&path, later).expect("written");
        let mut kept = Templates::read(Some(&path)).expect("read");
        kept.keep(template("Mine", 14)).expect("kept");
        kept.write(Some(&path)).expect("written");
        let text = std::fs::read_to_string(&path).expect("read");
        assert!(text.contains("teleport"), "{text}");
        let read = Templates::read(Some(&path)).expect("read");
        assert_eq!(read.all(), [template("Old", 12), template("Mine", 14)]);
        let _ = std::fs::remove_dir_all(folder);
    }

    #[test]
    fn a_template_s_file_is_named_after_it() {
        assert_eq!(file_stem("Youth plan"), "template-Youth-plan");
        assert_eq!(file_stem(r"Genç: 21/yaş \ altı"), "template-Genç-21-yaş-altı");
        assert_eq!(file_stem("../.."), "template");
        assert_eq!(clean_name("  Youth\tplan \n").expect("a name"), "Youthplan");
        assert!(clean_name(" \n ").is_err());
        assert_eq!(clean_name(&"x".repeat(80)).expect("a name").len(), LONGEST_NAME);
    }
}
