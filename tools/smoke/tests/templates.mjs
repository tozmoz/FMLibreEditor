// The user's templates: one made in the window (a condition, a change and a step on the game's own lists), its text
// read back as it is shared, exported to a file, and refused where it says nothing a template can say. Then the
// template on a whole squad: only those its condition is for are planned, applied, read back by the probe and undone as
// one batch; on one player it is not for, nothing; and healing, for the injured of a team at once.
import { existsSync, readFileSync } from "node:fs";
import { SHOWN, sleep } from "../lib/app.mjs";
import { clubPlayers, findPlayer, topClubs } from "../lib/witness.mjs";

export const name = "templates";
export const writes = true;

const NAME = "Smoke youth plan";
const SHARED = "Smoke shared";
const OLDEST = 23;
const FIELD = "attribute.crossing";
const DIALOG = `document.querySelector(".templates-dialog")`;
const inDialog = (selector) => `${DIALOG}?.querySelector(${JSON.stringify(selector)})`;

/** What the dialog's list says of its templates: name, line and kind. */
const LISTED = `[...(${DIALOG}?.querySelectorAll("tr[data-name]") ?? [])].map((tr) => ({
  name: tr.dataset.name, line: tr.querySelector(".templates-line").textContent, kind: tr.cells[1].textContent }))`;

export async function run({ app, report, probe }) {
  const before = await app.must("templates", {});
  report.check("no template of this test is kept yet", !before.some((t) => [NAME, SHARED].includes(t.name)));
  try {
    await inWindow(app, report);
    await shared(app, report);
    await squad(app, report, probe);
    await healing(app, report);
  } finally {
    for (const kept of [NAME, SHARED]) await app.invoke("delete_template", { name: kept });
  }
  const after = await app.must("templates", {});
  report.check("the templates kept before are the ones kept now",
    JSON.stringify(after) === JSON.stringify(before), after.map((t) => t.name).join(", "));
}

/** Opens the dialog from the command palette. */
async function open(app) {
  await app.chord("k");
  await app.waitFor(`document.querySelector(".palette input")`, "the palette");
  await app.setInput(`document.querySelector(".palette input")`, "templates");
  const option = `[...document.querySelectorAll(".palette-option")].find((o) => o.textContent.includes("Templates…"))`;
  await app.waitFor(option, "Templates in the palette");
  await app.click(option, "Templates in the palette");
  await app.waitFor(`${inDialog(".template-new")} && !${inDialog(".template-new")}.disabled`, "the templates' dialog");
}

/** A template made with the form: players of up to 23, crossing one up and never worse, injuries healed. */
async function inWindow(app, report) {
  await open(app);
  await app.click(inDialog(".template-new"), "New template");
  await app.waitFor(inDialog(".mass-field"), "the form");
  report.check("a new template cannot be saved before it is filled in", await app.js(`${inDialog(".template-save")}.disabled`));
  await app.setInput(inDialog("input[name=name]"), NAME);
  await app.click(inDialog(".mass-add-condition"), "Add condition");
  const condition = (selector) => inDialog(`.mass-condition ${selector}`);
  await app.waitFor(condition(".mass-condition-field"), "the condition's row");
  await app.setInput(condition(".mass-condition-field"), "age");
  await app.setInput(condition(".mass-condition-how"), "atMost");
  await app.setInput(condition("input"), OLDEST);
  await app.setInput(inDialog(".mass-row[data-row] .mass-field"), FIELD);
  await app.setInput(inDialog(".mass-row[data-row] .mass-op"), "add");
  await app.setInput(inDialog(".mass-row[data-row] .mass-value"), 1);
  await app.click(inDialog(".mass-keep input"), "Leave better values alone");
  await app.click(inDialog(".mass-add"), "Add a field");
  const second = `${DIALOG}.querySelectorAll(".mass-row[data-row]")[1]`;
  await app.waitFor(`${second}?.querySelector(".mass-field")`, "the second row");
  const heal = await app.js(`[...${second}.querySelector(".mass-field").options].find((o) => o.textContent === "Heal injuries")?.value`);
  await app.setInput(`${second}.querySelector(".mass-field")`, heal);
  await app.waitFor(`!${inDialog(".template-save")}.disabled`, "Save to be ready");
  await app.shot("templates-form");
  await app.click(inDialog(".template-save"), "Save");
  await app.waitFor(`${LISTED}.length > 0`, "the list with the template");
  const mine = (await app.js(LISTED)).find((row) => row.name === NAME);
  report.check("the list says whom the template is for and what it does",
    mine?.kind === "Players" && mine.line === `Age at most ${OLDEST} · Crossing +1 · Heal injuries`, JSON.stringify(mine));
  await app.shot("templates-list");
  const kept = (await app.must("templates", { entity: "player" })).find((t) => t.name === NAME);
  report.check("it is kept as the form says",
    JSON.stringify(kept?.only) === JSON.stringify([{ field: "age", atMost: OLDEST }]) && kept.keepBetter === true &&
      JSON.stringify(kept.steps) === JSON.stringify([{ field: FIELD, add: 1 }, { do: "heal" }]),
    JSON.stringify(kept));

  // Export writes the text that Copy gives, to a file of its own.
  await app.click(inDialog(`tr[data-name="${NAME}"] .template-export`), "Export");
  await app.waitFor(`${inDialog(".mass-result p")}?.textContent.length > 0`, "the export's outcome");
  const text = await app.must("template_text", { name: NAME });
  const written = await app.must("export_template", { name: NAME });
  report.check("Export writes the text it is shared as to a file",
    existsSync(written.path) && readFileSync(written.path, "utf8").trim() === text.trim() && JSON.parse(text).fmlibreTemplate === 1,
    written.file);

  // Leaving the form with changes asks first.
  await app.click(inDialog(`tr[data-name="${NAME}"] .template-open`), "the template");
  await app.waitFor(inDialog("input[name=name]"), "its form");
  await app.setInput(inDialog("input[name=name]"), `${NAME} 2`);
  await app.press("Escape");
  await app.waitFor(inDialog(".template-confirm"), "the question about the changes");
  await app.click(inDialog(".template-confirm"), "Discard");
  await app.waitFor(`${DIALOG}.dataset.face === "list"`, "the list");
  report.check("changes that are discarded are not kept", !(await app.must("templates", {})).some((t) => t.name === `${NAME} 2`));
}

/** The text of a template pasted into Import: a wrong one says what is wrong, a right one fills the form. */
async function shared(app, report) {
  const paste = async (text) => {
    await app.setInput(inDialog("textarea"), text);
    await app.click(inDialog(".template-read"), "Read");
  };
  await app.click(inDialog(".template-import-open"), "Import");
  await app.waitFor(inDialog("textarea"), "the box to paste into");
  const wrong = [
    ["a text that is no template", `{ "name": "x" }`, "template.notOne"],
    ["a change of a field there is not", JSON.stringify({ fmlibreTemplate: 1, name: "x", entity: "player", steps: [{ field: "nothing", add: 1 }] }), null],
    ["a change that says two things", JSON.stringify({ fmlibreTemplate: 1, name: "x", entity: "player", steps: [{ field: FIELD, add: 1, set: 3 }] }), "template.step"],
  ];
  for (const [what, text, code] of wrong) {
    const refused = await app.invoke("read_template", { text });
    report.check(`refused: ${what}`, !refused.ok && (code === null || refused.error.code === code), JSON.stringify(refused.error ?? refused.value));
  }
  await paste(wrong[0][1]);
  await app.waitFor(inDialog(".mass-error"), "why the text was not read");
  report.check("the window says why a text is not read", (await app.js(`${inDialog(".mass-error")}.textContent`)).length > 10);
  const club = { fmlibreTemplate: 1, name: SHARED, entity: "club", steps: [{ field: "finance.transfer_budget", percent: 150 }, { field: "reputation", atLeast: 5000 }] };
  await paste(JSON.stringify(club));
  await app.waitFor(`${DIALOG}.dataset.face === "form"`, "the form it fills");
  const form = await app.js(`({
    name: ${inDialog("input[name=name]")}.value,
    kind: ${inDialog("select[name=entity]")}.value,
    rows: [...${DIALOG}.querySelectorAll(".mass-row[data-row]")].map((row) => [...row.querySelectorAll("select, input")].map((x) => x.value)),
  })`);
  report.check("a pasted template fills the form",
    form.name === SHARED && form.kind === "club" &&
      JSON.stringify(form.rows) === JSON.stringify([["finance.transfer_budget", "percent", "150"], ["reputation", "atLeast", "5000"]]),
    JSON.stringify(form));
  await app.click(inDialog(".template-save"), "Save");
  await app.waitFor(`${LISTED}.length > 1`, "the list with both");
  const kept = (await app.must("templates", { entity: "club" })).find((t) => t.name === SHARED);
  report.check("and is kept as it was shared", JSON.stringify(kept?.steps) === JSON.stringify(club.steps), JSON.stringify(kept));

  // Deleted in the window, after a question.
  await app.click(inDialog(`tr[data-name="${SHARED}"] .template-delete`), "Delete");
  await app.waitFor(inDialog(".template-confirm"), "the question");
  await app.click(inDialog(".template-confirm"), "Delete");
  await app.waitFor(`!${LISTED}.some((row) => row.name === ${JSON.stringify(SHARED)})`, "the template gone");
  report.check("deleted in the window, it is gone", !(await app.must("templates", {})).some((t) => t.name === SHARED));
  await app.click(inDialog(".mass-close"), "Close");
  await app.waitFor(`!${DIALOG}`, "the dialog to close");
}

/** The template on the squad of a club no human manages, from the squad's menu; and on one it is not for. */
async function squad(app, report, probe) {
  const club = (await topClubs(app, 12)).at(-1);
  await app.openClub(club.name, club.uid);
  await app.click(
    `[...document.querySelectorAll(".profile-tabs [role=tab]")].filter(${SHOWN}).find((t) => t.textContent.trim() === "Squad")`,
    "the Squad tab");
  const more = `[...document.querySelectorAll(".squad-buttons .squad-more")].filter(${SHOWN})[0]`;
  await app.waitFor(`${more} && !${more}.disabled`, "More actions", 30000);
  await app.click(more, "More actions");
  const item = `document.querySelector('.squad-actions-menu [data-action="massEdit"]')`;
  await app.waitFor(item, "Mass edit in the menu");
  await app.click(item, "Mass edit");
  const mass = `document.querySelector(".mass-dialog")`;
  await app.waitFor(`${mass}?.querySelector("select[name=start]")`, "the mass edit's form");
  const scope = await app.js(`${mass}.querySelector(".mass-scope").textContent`);
  report.check("the squad's menu opens a mass edit of the team", scope.includes(club.name), scope);
  const start = await app.js(`[...${mass}.querySelector("select[name=start]").options].find((o) => o.textContent === ${JSON.stringify(NAME)})?.value`);
  await app.setInput(`${mass}.querySelector("select[name=start]")`, start);
  await app.waitFor(`${mass}.querySelector(".mass-preview") && !${mass}.querySelector(".mass-preview").disabled`, "the form filled");
  await app.click(`${mass}.querySelector(".mass-preview")`, "Preview");
  await app.waitFor(`${mass}.querySelector(".mass-summary").textContent !== ""`, "the preview", 30000);
  const summary = await app.js(`${mass}.querySelector(".mass-summary").textContent`);
  await app.shot("templates-squad");

  // The same by command, to compare with the probe.
  const players = await clubPlayers(app, club, 200);
  const uids = players.map((player) => player.uid);
  const young = players.filter((player) => player.age != null && player.age <= OLDEST);
  const template = (await app.must("templates", { entity: "player" })).find((t) => t.name === NAME);
  const read = (uid) => probe.get("player", uid, [FIELD])[FIELD];
  const sample = [...young.slice(0, 3), ...players.filter((p) => p.age != null && p.age > OLDEST).slice(0, 2)];
  const old = sample.map((player) => read(player.uid));
  const plan = await app.must("plan_mass_edit", { query: "", filters: {}, template, uids });
  report.check("the template plans for those its condition is for, and the window says how many",
    plan.targets === players.length && plan.matching === young.length && plan.rows.every((row) => young.some((p) => p.uid === row.uid)) &&
      /meets? the conditions/.test(summary),
    `${plan.matching} of ${plan.targets}, ${plan.changes} changes; ${summary}`);
  const done = await app.must("apply_mass_edit", { id: plan.id });
  const now = sample.map((player) => read(player.uid));
  report.check("applied, the young ones cross better and the others as before",
    done.applied === plan.changes && done.failed.length === 0 &&
      sample.every((player, i) => now[i] === (player.age <= OLDEST ? Math.min(100, old[i] + 5) : old[i])),
    `${old.join(", ")} → ${now.join(", ")}`);
  const undone = await app.must("undo_batch", { batch: done.batch });
  report.check("undone as one batch", undone.undone === done.applied && undone.failed.length === 0 &&
    sample.every((player, i) => read(player.uid) === old[i]));

  // Applying the window's preview now, after another one, writes nothing.
  await app.click(`${mass}.querySelector(".mass-apply")`, "Apply");
  await app.waitFor(`${mass}.querySelector(".mass-error")`, "the window saying its preview is out of date", 15000);
  report.check("the window's own preview, now an old one, is not applied", sample.every((player, i) => read(player.uid) === old[i]));
  await app.click(`${mass}.querySelector(".mass-close")`, "Close");
  await app.waitFor(`!${mass}`, "the dialog to close");
  await app.press("Escape");

  const one = players.find((player) => player.age != null && player.age > OLDEST);
  if (one) {
    const refused = await app.must("plan_template", { name: NAME, uid: one.uid });
    report.check("for a player it is not for, the template says so and changes nothing",
      refused.changes === 0 && refused.rows.length === 0 && refused.unmet[0]?.field === "age" && refused.unmet[0].value === one.age,
      `${one.name} (${one.age}): ${JSON.stringify(refused.unmet)}`);
  }
}

/** Healing as a step: the injured of a player's club at once, each named in the preview, and undone. */
async function healing(app, report) {
  const found = await findPlayer(app, (details) => details.injuries.length > 0);
  if (!found) {
    report.skip("a template heals the injured of a team", "no injured player among the best players of the best known clubs");
    return;
  }
  const players = await clubPlayers(app, found.club, 200);
  const template = { entity: "player", steps: [{ do: "heal" }] };
  const plan = await app.must("plan_mass_edit", { query: "", filters: {}, template, uids: players.map((p) => p.uid) });
  const named = plan.heals.some((heal) => heal.uid === found.player.uid && heal.injuries === found.player.injuries.length);
  const done = await app.must("apply_mass_edit", { id: plan.id });
  const healed = await app.must("player_details", { uid: found.player.uid });
  report.check("a template heals the injured of a team",
    named && plan.healCount === plan.changes && done.applied === plan.changes && healed.injuries.length === 0,
    `${plan.healCount} of ${players.length} at ${found.club.name}`);
  const undone = await app.must("undo_batch", { batch: done.batch });
  await sleep(200);
  const back = await app.must("player_details", { uid: found.player.uid });
  report.check("and the undo gives them back", undone.undone === done.applied && undone.failed.length === 0 &&
    back.injuries.length === found.player.injuries.length, JSON.stringify(undone.failed.slice(0, 2)));
}
