// The realistic career mode (realistic.rs in the core and in the app), on copies of the app with a data folder of their
// own: switched on in the window, what the lists, the profiles, a file and the searches then keep back, held against
// what they said before; what is refused, and what is still open; the report; and switched off again, everything as it
// was. That much writes nothing to the game. With --writes, a change made before can be undone while its group is closed,
// a freeze of a closed group waits, and a change of an open group is counted; one the scouts do not know comes to the
// user's club and goes back; and a boost whose day is over goes back as a copy connects, and as the career is continued in
// a save the app has not seen. A restart finds the rules.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { App, SHOWN, sleep } from "../lib/app.mjs";
import { clubPlayers, humanClubs, topClubs } from "../lib/witness.mjs";

export const name = "realistic";
export const writes = false;

/** Long enough for the app's hold, every 2 s, to have looked at what the probe changed. */
const HOLD = 6000;
const BAND = 20;
const HIDDEN = ["consistency", "dirtiness", "important_matches", "injury_proneness", "versatility"];
const PACE = "attribute.pace";
/** An attribute at its best, as stored, and a fee in pounds. */
const BEST = 100;
const FEE = 1_000_000;
const COLUMNS = [PACE, "attribute.consistency", "scouts.knowledge"];
const SEARCH = { query: "", limit: 200, orders: [{ by: "currentAbility", ascending: false }], columns: COLUMNS };

const DIALOG = `document.querySelector(".realistic-dialog")`;
const inDialog = (selector) => `${DIALOG}?.querySelector(${JSON.stringify(selector)})`;
const ROW = `[...document.querySelectorAll(".settings-menu [role=menuitem]")].find((b) => b.textContent.includes("Realistic career…"))`;
const TAG = `document.querySelector(".status > .tag")`;

const number = ({ year, month, day }) => year * 10000 + month * 100 + day;
/** The lowest ability of the range `ability` is shown as. */
const banded = (ability) => (ability <= 0 ? 0 : Math.max(1, Math.floor(Math.min(ability, 199) / BAND) * BAND));
const isWellKnown = (player) => (player.scouted?.level ?? 0) >= 4;

export async function run({ app, report, probe, connection, writes: mayWrite }) {
  const [mine] = await humanClubs(app);
  if (mine === undefined) {
    report.skip("the realistic career mode", "the user manages no club in this save");
    return;
  }
  const data = join(app.folder, "realistic-data");
  rmSync(data, { recursive: true, force: true });
  const start = (port, folder, known = data) =>
    App.start({ exe: app.exe, port: app.port + port, folder: join(app.folder, folder), env: { FMLIBRE_DATA: known } });
  let copy;
  let early = null;
  try {
    copy = await start(2, "realistic-first");
    await copy.connect();
    const view = await copy.must("realistic_career");
    const { on, closed, ...see } = view.rules;
    report.check("a career starts without it", view.kept && !on && view.since === null && view.loosened === 0, JSON.stringify(view.rules));
    report.check("with everything hidden and abilities closed for when it is switched on",
      Object.values(see).every(Boolean) && closed.join() === "abilities", JSON.stringify(view.rules));

    const witnesses = await pick(copy, mine);
    report.note(`witnesses: ${Object.entries(witnesses).map(([what, player]) => `${what} ${player?.name ?? "none"}`).join(", ")}`);
    const scouts = view.scouts !== null;
    if (!scouts) {
      report.skip("only what the scouts know", "their reports are not read in this version of the game");
    }
    const before = await look(copy, witnesses);
    if (mayWrite && connection.editable) {
      early = noted(probe, witnesses.own);
      early.change = await changeBefore(copy, early);
    }

    await switchOn(copy, report);
    await covered(copy, report, { before, witnesses, scouts, mine, connection });
    await refused(copy, report, witnesses, connection);
    await inWindow(copy, report, witnesses, scouts);
    let moves = 0;
    if (early === null) {
      report.skip("what is written while it is on", "writes to the game: run with --writes, on a save you can lose");
    } else {
      await written(copy, report, probe, early);
      if (scouts) moves = await bought(copy, report, probe, mine);
    }
    await reported(copy, report, connection.gameDate, early !== null, moves);

    const was = await copy.must("realistic_career");
    await choose(copy, (rules) => ({ ...rules, on: false }));
    const after = await look(copy, witnesses);
    report.check("switched off, everything is as it was", JSON.stringify(after.shown) === JSON.stringify(before.shown), difference(after.shown, before.shown));
    const { loosened, lastLoosened, since } = await copy.must("realistic_career");
    report.check("the report notes that the rules were loosened", loosened === was.loosened + 1 && lastLoosened.at > (was.lastLoosened?.at ?? 0) && since.at === was.since.at,
      `${was.loosened} → ${loosened} times`);
    await choose(copy, (rules) => ({ ...rules, on: true, ranges: false, closed: ["clubs"] }));
    // A career whose file the game does not tell waits to be switched on, so nothing goes back by itself.
    const boosts = early !== null && (await copy.must("career")).fileKnown;
    // Something for the file to remember of the career.
    if (boosts) await copy.must("freeze_fitness", { uid: early.own.uid, frozen: true });
    report.check("no errors in the first copy's console", copy.consoleProblems.length === 0, copy.consoleProblems.slice(0, 3).join(" || "));
    copy.close();
    copy = null;

    if (boosts) leaveBoost(data, probe, early, connection.gameDate);
    copy = await start(4, "realistic-second");
    const { realistic } = await copy.connect();
    report.check("a restart finds the rules", realistic.on && !realistic.ranges && realistic.hidePotential && realistic.closed.join() === "clubs", JSON.stringify(realistic));
    report.check("and the window goes by them", await copy.js(`document.documentElement.dataset.noPotential === "" && ${TAG}?.textContent === "Realistic"`));
    if (boosts) {
      await boostOver(copy, report, probe, early, before.people.own, "as the app connects");
    } else {
      report.skip("a boost whose day is over goes back as the app connects", early === null ? "writes to the game: run with --writes" : "the game does not tell the save's file");
    }
    report.check("no errors in the second copy's console", copy.consoleProblems.length === 0, copy.consoleProblems.slice(0, 3).join(" || "));

    if (boosts) {
      copy.close();
      copy = null;
      const other = join(app.folder, "realistic-other");
      const managers = otherSave(data, other);
      leaveBoost(other, probe, early, connection.gameDate);
      copy = await start(6, "realistic-third", other);
      const { realistic: none } = await copy.connect();
      // Connecting took this save's record: the career continued has one to take as well.
      rmSync(join(other, "timeline"), { recursive: true, force: true });
      await copy.must("continue_career", { from: managers });
      const { rules } = await copy.must("realistic_career");
      report.check("a career continued in another save brings its rules", !none.on && rules.on && rules.closed.join() === "clubs", JSON.stringify(rules));
      await boostOver(copy, report, probe, early, before.people.own, "as its career is continued in another save");
      report.check("no errors in the third copy's console", copy.consoleProblems.length === 0, copy.consoleProblems.slice(0, 3).join(" || "));
    }
  } finally {
    copy?.close();
    if (early !== null) putBack(report, probe, early);
  }
}

/** One player of the user's own, one the scouts know well, one they know a little and one they have no report on. */
async function pick(app, mine) {
  const [own] = await clubPlayers(app, { uid: mine }, 1);
  const { rows } = await app.must("search_players", { query: "", limit: 1000, filter: { scouts: { reported: true } } });
  const [, club] = await topClubs(app, 2);
  const strangers = await clubPlayers(app, club, 60);
  return {
    own,
    known: rows.find(isWellKnown),
    heardOf: rows.find((player) => player.scouted && !isWellKnown(player)),
    stranger: strangers.find((player) => !player.scouted && player.clubUid !== mine),
  };
}

/** What the lists, the profiles and a file say, for what is kept back later to be held against. */
async function look(app, witnesses) {
  const page = await app.must("search_players", SEARCH);
  const uids = page.rows.map((player) => player.uid);
  const people = {};
  for (const [what, player] of Object.entries(witnesses)) {
    if (player) people[what] = await app.must("player_details", { uid: player.uid });
  }
  const staff = (await app.must("search_staff", { query: "", limit: 50 })).rows;
  const shown = {
    order: uids,
    abilities: page.rows.map((player) => [player.currentAbility, player.potentialAbility]),
    extra: page.extra,
    people: Object.fromEntries(Object.entries(people).map(([what, { attributes, personality, traits, currentAbility, potentialAbility }]) =>
      [what, { attributes, personality, traits, currentAbility, potentialAbility }])),
    staff: staff.map((member) => [member.uid, member.currentAbility, member.potentialAbility]),
  };
  return { shown, rows: page.rows, people };
}

/** Where two looks part, in a few words. */
function difference(a, b) {
  const parts = Object.keys(a).filter((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]));
  return parts.length === 0 ? "" : `${parts.join(", ")} changed`;
}

/** Opens the window from the settings menu. */
async function open(app) {
  await app.click(`document.querySelector(".settings-toggle")`, "the settings menu");
  await app.waitFor(ROW, "Realistic career… in the menu");
  const said = await app.js(`${ROW}.textContent`);
  await app.click(ROW, "Realistic career…");
  await app.waitFor(inDialog(".realistic-on input"), "the window");
  return said;
}

/** Waits until the lists are read again by the new rules. */
async function settled(app) {
  await app.waitFor(`!${DIALOG} && !document.querySelector(".masthead .busy")`, "the lists read again", 180000);
  await sleep(800);
}

async function switchOn(app, report) {
  const said = await open(app);
  report.check("the settings say that it is off", said.endsWith("Off"), said);
  const waits = await app.js(`[...${DIALOG}.querySelectorAll("fieldset")].every((set) => set.disabled)`);
  report.check("its rules wait while it is off", waits);
  await app.click(inDialog(".realistic-on input"), "the box that switches it on");
  await app.waitFor(inDialog(".realistic-save:not([disabled])"), "Save");
  await app.shot("realistic-rules");
  await app.click(inDialog(".realistic-save"), "Save");
  await settled(app);
  const tag = await app.js(`${TAG}?.textContent ?? ""`);
  report.check("the foot of the window says that it is on", tag === "Realistic", tag);
}

/** Gives the career the rules `change` makes of the present ones, and has the lists read again, as the window does. */
async function choose(app, change) {
  const { rules } = await app.must("realistic_career");
  await app.must("set_realistic", { rules: change(rules) });
  await app.must("reload");
}

/** What is kept back, against what was shown before. */
async function covered(app, report, { before, witnesses, scouts, mine }) {
  const now = await look(app, witnesses);
  const were = new Map((await allOf(app, before.rows)).map((player) => [player.uid, player]));
  report.check("no potential is told in the lists", [...were.values(), ...now.rows].every((player) => player.potentialAbility === 0));
  const own = await clubPlayers(app, { uid: mine }, 500);
  const ownUids = new Set(own.map((player) => player.uid));
  const isShown = (player) => !scouts || ownUids.has(player.uid) || isWellKnown(player);
  const wrong = before.rows.filter((old) => {
    const player = were.get(old.uid);
    // One of the user's own can be with another club, on loan: the app knows him by the team that lists him.
    return player.currentAbility !== banded(old.currentAbility) && !(player.currentAbility === 0 && !isShown(player));
  });
  report.check("an ability is the range it is in, or not told", wrong.length === 0,
    wrong.slice(0, 3).map((old) => `${old.name}: ${old.currentAbility} → ${were.get(old.uid).currentAbility}`).join(", "));
  const [pace, consistency] = [0, 1].map((at) => now.shown.extra.map((values) => values[at]));
  report.check("the added columns tell no hidden attribute", consistency.every((value) => value === null) && before.shown.extra.some((values) => values[1] !== null));
  report.check("and an attribute only of those whose ability is told", now.rows.every((player, at) => (pace[at] === null) === (player.currentAbility === 0)));
  report.check("the lists sort by what is told", now.rows.every((player, at) => at === 0 || player.currentAbility <= now.rows[at - 1].currentAbility));

  const { own: mineNow, known, heardOf, stranger } = now.people;
  const attributes = Object.keys(before.people.own.attributes);
  const told = attributes.filter((key) => !HIDDEN.includes(key));
  for (const [what, person] of [["one of the user's own", mineNow], ["one the scouts know well", known]]) {
    if (!person) {
      report.skip(`the profile of ${what}`, "there is none in this save");
      continue;
    }
    report.check(`the profile of ${what} has his attributes, without the hidden ones and the personality`,
      told.every((key) => key in person.attributes) && HIDDEN.every((key) => !(key in person.attributes)) &&
        Object.keys(person.personality).length === 0 && person.potentialAbility === 0 && person.currentAbility % BAND <= 1 && person.currentAbility > 0,
      `CA ${person.currentAbility}, PA ${person.potentialAbility}, ${Object.keys(person.attributes).length} attributes`);
  }
  if (scouts) {
    for (const [what, person] of [["one they know a little", heardOf], ["one they have no report on", stranger]]) {
      if (!person) {
        report.skip(`the profile of ${what}`, "there is none in this save");
        continue;
      }
      report.check(`the profile of ${what} keeps ability, attributes and traits back`,
        person.currentAbility === 0 && person.potentialAbility === 0 && Object.keys(person.attributes).length === 0 && person.traits.length === 0,
        `CA ${person.currentAbility}, ${Object.keys(person.attributes).length} attributes, ${person.traits.length} traits`);
    }
  }
  report.check("staff have a range too, and no potential",
    now.shown.staff.every(([uid, ability, potential]) => {
      const old = before.shown.staff.find(([one]) => one === uid);
      return potential === 0 && (old === undefined || ability === banded(old[1]));
    }));
  // A least ability in the middle of a range takes in everyone shown with that range, whoever asks.
  const asked = { minCurrentAbility: 150 };
  const { total } = await app.must("search_staff", { query: "", limit: 1, filter: asked });
  const file = await app.must("export_staff", { query: "", filter: asked, format: "json" });
  const edit = await app.must("plan_mass_edit", {
    query: "",
    filters: { staffFilter: asked },
    template: { entity: "staff", steps: [{ field: "reputation.current", add: 1 }] },
  });
  report.check("a file and a mass edit of staff take in whom the list does", total > 0 && file.count === total && edit.targets === total,
    `${total} in the list, ${file.count} in the file, ${edit.targets} in the mass edit`);
  // A B team is a club of its own to the game.
  const squads = await app.must("club_squads", { uid: mine });
  const linked = squads.filter((team) => team.linkedClub != null).flatMap((team) => team.players);
  if (linked.length === 0) {
    report.skip("the players of the user's B team are his own", "his club has no team of another club's");
  } else {
    report.check("the players of the user's B team are his own", linked.every((player) => player.currentAbility > 0),
      `${linked.filter((player) => player.currentAbility > 0).length} of ${linked.length} are shown`);
  }

  const best = await app.must("search_players", { query: "", limit: 1, filter: { minPotentialAbility: 1 } });
  report.check("a search by potential finds nobody", best.total === 0, String(best.total));
  const { path } = await app.must("export_players", { query: before.rows[0].name, format: "json" });
  const { players } = JSON.parse(readFileSync(path, "utf8"));
  const isTold = (values) => Object.values(values ?? {}).some((value) => value !== null);
  report.check("a file leaves out what is kept back",
    players.length > 0 && players.every((player) =>
      player.potentialAbility === null && !isTold(player.personality) && HIDDEN.every((key) => JSON.stringify(player).match(new RegExp(`"${key}": ?\\d`)) === null)),
    `${players.length} players, CA ${players[0]?.currentAbility}`);
}

/** The players of `rows` as the lists have them now. */
const allOf = (app, rows) => app.must("players_by_uid", { uids: rows.map((player) => player.uid) });

/** What is refused, each by its reason, and what is still open. */
async function refused(app, report, { own, stranger }, { editable, gameDate }) {
  const code = async (command, args) => {
    const answer = await app.invoke(command, args);
    return answer.ok ? "done" : `${answer.error.code}${answer.error.params?.group ? ` ${answer.error.params.group}` : ""}`;
  };
  const edit = async (field, value) => {
    const { applied, failed } = await app.must("apply_edits", { entity: "player", uid: own.uid, edits: [{ field, value }] });
    return applied.length > 0 ? "done" : `${failed[0].error.code}${failed[0].error.params?.group ? ` ${failed[0].error.params.group}` : ""}`;
  };
  const cases = [
    ["an attribute", await edit(PACE, 50), "guard.closed abilities"],
    ["a potential", await edit("potential_ability", 150), "guard.closed abilities"],
    ["best attributes", await code("max_attributes", { uid: own.uid }), "guard.closed abilities"],
    ["who becomes what", await code("youth_quality", {}), "realistic.noForecast"],
    ["the future of a player", await code("player_future", { uid: (stranger ?? own).uid }), "realistic.noForecast"],
  ];
  for (const [what, said, wanted] of cases) {
    report.check(`${what} is refused`, said === wanted, said);
  }
  const fields = await app.must("edit_fields", { entity: "player" });
  const isClosed = (key) => fields.find((field) => field.key === key)?.closed;
  report.check("the window is told what is closed", isClosed(PACE) && isClosed("potential_ability") && isClosed("attribute.consistency") && isClosed("morale") === false);
  const values = await app.must("read_values", { entity: "player", uid: own.uid });
  report.check("and has no value of it", !(PACE in values) && !("potential_ability" in values) && "morale" in values, `${Object.keys(values).length} values`);

  await choose(app, (rules) => ({ ...rules, closed: ["abilities", "contracts", "fitness"] }));
  const cannot = [
    ["a release", await code("release_player", { uid: own.uid }), "guard.closed contracts"],
    ["a cure", await code("heal_player", { uid: own.uid }), "guard.closed fitness"],
    ["a morale", await edit("morale", 15), "guard.closed fitness"],
  ];
  for (const [what, said, wanted] of cannot) {
    report.check(`${what} is refused once its group is closed`, said === wanted, said);
  }
  if (editable && gameDate && own.potentialAbility < 200) {
    await choose(app, (rules) => ({ ...rules, ranges: false, scoutedOnly: false, closed: [] }));
    const by = { year: gameDate.year + 1, month: 6, day: 30 };
    const { ok, error } = await app.invoke("set_development_target", { uid: own.uid, ability: 200, by });
    report.check("a target above a hidden potential is refused without telling it",
      !ok && error.code === "development.targetHigh" && error.params?.potential === undefined, JSON.stringify(error));
  }
  await choose(app, (rules) => ({ ...rules, ranges: true, scoutedOnly: true, closed: ["abilities"] }));
}

/** The window: the list, a profile, and the sections that would foretell. */
async function inWindow(app, report, { known, stranger }, scouts) {
  await app.openTab("Players");
  await app.waitFor(`document.querySelector(".player-grid tbody tr .ability")`, "the players", 30000);
  const heads = await app.js(`[...document.querySelectorAll(".player-grid thead th")].filter(${SHOWN}).map((th) => th.textContent.trim())`);
  report.check("the list has no column of the potential", heads.includes("CA") && !heads.includes("PA"), heads.join(" "));
  const first = await app.js(`document.querySelector(".player-grid tbody tr .ability").textContent`);
  report.check("and ranges of the ability", /^\d+–\d+$/.test(first), first);
  await app.shot("realistic-list");

  const openPlayer = async (player) => {
    await app.setInput(`[...document.querySelectorAll(".search input")].find(${SHOWN})`, String(player.uid));
    const row = `[...document.querySelectorAll(".player-grid tbody tr")].find((tr) => tr.textContent.includes(${JSON.stringify(player.name)}))`;
    await app.waitFor(row, `the row of ${player.name}`);
    await sleep(600);
    await app.click(row, `the row of ${player.name}`);
    await app.profileTab("Attributes");
    await sleep(500);
    return app.js(`(() => {
      const profile = [...document.querySelectorAll(".profile")].find(${SHOWN});
      return { abilities: [...profile.querySelectorAll(".ability")].map((e) => e.textContent), text: profile.innerText };
    })()`);
  };
  if (scouts && stranger) {
    const { abilities, text } = await openPlayer(stranger);
    report.check("the profile of one they have no report on has question marks, and says why",
      abilities.length > 0 && abilities.every((ability) => ability === "?") && text.includes("Your scouts do not know this player well enough yet."),
      `${stranger.name}: ${abilities.join(" ")}`);
    await app.shot("realistic-stranger");
  }
  if (scouts && known) {
    const { abilities } = await openPlayer(known);
    report.check("that of one they know well has a range and no potential", abilities.length >= 2 && /^\d+–\d+$/.test(abilities[0]) && abilities[1] === "?",
      `${known.name}: ${abilities.join(" ")}`);
    await app.profileTab("Overview");
    const line = await app.js(`[...document.querySelectorAll(".scout-line")].find(${SHOWN})?.innerText.replace(/\\s+/g, " ") ?? ""`);
    report.check("and what the scouts say of him", line.includes(`${known.scouted.knowledge}%`), line);
    const grade = await app.js(`[...document.querySelectorAll(".scout-line .scout-grade")].find(${SHOWN})?.title ?? ""`);
    report.check("their own grade, noting that the game's overall one also counts the analyst's",
      grade.startsWith(`Scout recommendation: ${known.scouted.recommendation}/100\n`) && grade.includes("analyst"), grade);
    await app.shot("realistic-known");
  }
  await app.setInput(`[...document.querySelectorAll(".search input")].find(${SHOWN})`, "");

  await app.openTab("Scouting");
  await app.waitFor(`document.querySelector('.scout-groups [data-group="youth"]')`, "the groups", 60000);
  await app.click(`document.querySelector('.scout-groups [data-group="youth"]')`, "Youth");
  await sleep(800);
  const sections = await app.js(`({
    group: document.querySelector('.scout-groups [aria-pressed="true"]')?.dataset.group,
    tabs: [...document.querySelectorAll('.scout-sections [data-tab]')].map((tab) => tab.dataset.tab),
    intake: document.querySelector(".scout-youth")?.checkVisibility() ?? false,
  })`);
  // One section stands alone, without a row to choose it from.
  report.check("Scouting has no section that foretells", sections.group === "youth" && sections.tabs.length === 0 && sections.intake, JSON.stringify(sections));
}

/** The two attributes of `own` this test changes and freezes, as they are before it writes anything. */
function noted(probe, own) {
  const [corners, throws] = ["attribute.corners", "attribute.long_throws"];
  return { own, were: probe.get("player", own.uid, [corners, throws]), corners, throws };
}

/** Before it is switched on: an attribute changed by the editor, and another frozen. */
async function changeBefore(app, { own, were, corners, throws }) {
  const { uid } = own;
  const value = were[corners] >= 50 ? were[corners] - 5 : were[corners] + 5;
  const { applied } = await app.must("apply_edits", { entity: "player", uid, edits: [{ field: corners, value }] });
  await app.must("set_attribute_rules", { entity: "player", uids: [uid], fields: [throws], hold: { kind: "exact" }, until: null });
  return applied[0];
}

/** While it is on: the earlier change undone, the freeze waiting, and a change of an open group written. */
async function written(app, report, probe, { own, were, corners, throws, change }) {
  const { uid } = own;
  const read = (field) => probe.get("player", uid, [field])[field];
  const fitness = ["condition"];
  const [before] = fitness.map(read);
  try {
    const lower = were[throws] - 5;
    if (lower < 5) {
      report.skip("a freeze of a closed group waits", `${own.name}'s ${throws} is too low to lower`);
    } else {
      probe.set("player", uid, throws, lower);
      await sleep(HOLD);
      report.check("a freeze of a closed group waits", read(throws) === lower, `${were[throws]} → ${lower}, reads ${read(throws)}`);
      await choose(app, (rules) => ({ ...rules, scoutedOnly: false, closed: [] }));
      await sleep(HOLD);
      report.check("and goes on once the group is open", read(throws) === were[throws], `reads ${read(throws)}`);
      await choose(app, (rules) => ({ ...rules, scoutedOnly: true, closed: ["abilities"] }));
    }
    const undone = await app.invoke("undo_change", { id: change.id });
    report.check("a change made before is undone though its group is closed", undone.ok && read(corners) === were[corners], undone.ok ? `reads ${read(corners)}` : JSON.stringify(undone.error));
    const again = await app.invoke("redo_change", { id: change.id });
    report.check("but not made again", !again.ok && again.error.code === "guard.closed" && read(corners) === were[corners], JSON.stringify(again.ok ? again.value : again.error));

    const value = before >= 9000 ? before - 700 : before + 700;
    const { applied, failed } = await app.must("apply_edits", { entity: "player", uid, edits: [{ field: "condition", value }] });
    report.check("a value of an open group is written", applied.length === 1 && read("condition") === value, JSON.stringify(failed));
    if (applied.length === 1) await app.must("undo_change", { id: applied[0].id });
    report.check("and undone", read("condition") === before, `reads ${read("condition")}`);
  } finally {
    await app.invoke("set_attribute_rules", { entity: "player", uids: [uid], fields: [throws], hold: null, until: null });
    for (const field of [corners, throws]) probe.set("player", uid, field, were[field]);
    const now = probe.get("player", uid, [corners, throws]);
    report.check("his values are as they were", now[corners] === were[corners] && now[throws] === were[throws], JSON.stringify(now));
  }
}

/**
 * One the scouts do not know comes to the user's club by the editor's hand: he is the user's own at once, and a stranger
 * again once that is undone. The fee he would cost is paid out of frozen money too while clubs are closed, as its freeze
 * waits then. How many moves were made and undone.
 */
async function bought(app, report, probe, mine) {
  const ask = (player) => app.invoke("plan_club_move", { uid: player.uid, club: mine, terms: {}, fee: FEE, release: null });
  let player = null;
  let refusals = 0;
  search: for (const club of (await topClubs(app, 6)).slice(1)) {
    for (const one of (await clubPlayers(app, club, 40)).filter((one) => !one.scouted && one.currentAbility === 0).slice(0, 10)) {
      if ((await ask(one)).ok) {
        player = one;
        break search;
      }
      refusals++;
    }
  }
  if (player === null) {
    report.skip("one the scouts do not know comes to the user's club", `none the app agrees to move, ${refusals} refused`);
    return 0;
  }

  const balance = async () => {
    const plan = await ask(player);
    return plan.ok ? plan.value.fee?.buyer?.balance : null;
  };
  await choose(app, (rules) => ({ ...rules, closed: ["abilities"] }));
  await app.must("freeze_money", { club: mine, frozen: true });
  try {
    const held = await balance();
    await choose(app, (rules) => ({ ...rules, closed: ["abilities", "clubs"] }));
    const waits = await balance();
    report.check("a fee leaves frozen money alone, but not while its freeze waits",
      held && waits && held.after === held.before && waits.after === waits.before - FEE, JSON.stringify({ held, waits }));
  } finally {
    await app.invoke("freeze_money", { club: mine, frozen: false });
    await choose(app, (rules) => ({ ...rules, closed: ["abilities"] }));
  }

  const look = async () => {
    const { currentAbility, attributes, clubUid } = await app.must("player_details", { uid: player.uid });
    const [row] = await app.must("players_by_uid", { uids: [player.uid] });
    return { ability: currentAbility, row: row.currentAbility, attributes: Object.keys(attributes).length, pace: attributes.pace?.raw, club: clubUid };
  };
  const stranger = await look();
  const game = probe.get("player", player.uid, ["current_ability", PACE]);
  const moved = await app.must("move_player", { uid: player.uid, club: mine, terms: {}, fee: null, release: null });
  let own;
  let undone;
  try {
    own = await look();
  } finally {
    undone = await app.invoke("undo_change", { id: moved.id });
  }
  const back = await look();
  report.check("one who comes to the user's club is his own at once",
    stranger.row === 0 && stranger.attributes === 0 && own.club === mine && own.ability === banded(game.current_ability) && own.row === own.ability &&
      own.pace === game[PACE],
    `${player.name}, CA ${game.current_ability}: ${JSON.stringify({ stranger, own })}`);
  report.check("and a stranger again once that is undone", undone.ok && JSON.stringify(back) === JSON.stringify(stranger),
    undone.ok ? JSON.stringify(back) : JSON.stringify(undone.error));
  return 1;
}

/**
 * Leaves the game and the files of the data folder `data` as an app does that was closed on the day before with `own`
 * boosted, for the next one to put back as it connects: two of his attributes at their best, and what they were in the
 * file. His record of that week is still to be taken then.
 */
function leaveBoost(data, probe, { own, were }, today) {
  const file = join(data, "frozen.json");
  const remembered = JSON.parse(readFileSync(file, "utf8"));
  const [save] = Object.values(remembered.saves).filter((save) => (save.fitness ?? []).includes(own.uid));
  save.boosts = { ...save.boosts, [own.uid]: { day: number(today) - 1, originals: were, active: true } };
  writeFileSync(file, JSON.stringify(remembered));
  rmSync(join(data, "timeline"), { recursive: true, force: true });
  for (const field of Object.keys(were)) probe.set("player", own.uid, field, BEST);
}

/**
 * Makes `folder` a data folder that knows the career of the data folder `data` by its managers alone, as one of a save
 * the app has not seen would be offered it: what is frozen and its rules. The name it has there.
 */
function otherSave(data, folder) {
  const { saves } = JSON.parse(readFileSync(join(data, "frozen.json"), "utf8"));
  const [[key, kept]] = Object.entries(saves);
  const [managers] = key.split("@");
  const rules = (career) => join("realistic", `${career.replace(/[^A-Za-z0-9+]/g, "-")}.json`);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(join(folder, "realistic"), { recursive: true });
  writeFileSync(join(folder, "frozen.json"), JSON.stringify({ saves: { [managers]: kept } }));
  copyFileSync(join(data, rules(key)), join(folder, rules(managers)));
  return managers;
}

/** The boost went back: his row and his profile have him whole all the same, and so does his record. */
async function boostOver(app, report, probe, { own, were }, before, when) {
  const fields = Object.keys(were);
  const now = probe.get("player", own.uid, fields);
  report.check(`a boost whose day is over goes back ${when}`, fields.every((field) => now[field] === were[field]), JSON.stringify({ were, now }));
  const [row] = await app.must("players_by_uid", { uids: [own.uid] });
  const { attributes } = await app.must("player_details", { uid: own.uid });
  report.check("and leaves the user's own player whole in the lists", row.currentAbility === before.currentAbility && attributes.pace.raw === before.attributes.pace.raw,
    `CA ${before.currentAbility} → ${row.currentAbility}, ${Object.keys(attributes).length} attributes`);
  const { series } = await app.must("player_progress", { uid: own.uid });
  const abilities = series.current_ability ?? [];
  report.check("and in the record of his development", abilities.length > 0 && abilities.every((ability) => ability === before.currentAbility), JSON.stringify(abilities));
}

/** Whatever a step left, written back as it was. */
function putBack(report, probe, { own, were }) {
  const fields = Object.keys(were);
  const left = fields.filter((field) => probe.get("player", own.uid, [field])[field] !== were[field]);
  for (const field of left) probe.set("player", own.uid, field, were[field]);
  const now = probe.get("player", own.uid, fields);
  report.check("his attributes are as they were at the end", fields.every((field) => now[field] === were[field]), `${left.length} written back`);
}

/** The report: when it began, and what was changed, by group. */
async function reported(app, report, today, wrote, moves) {
  const view = await app.must("realistic_career");
  report.check("the report says since when", view.since !== null && (today == null || number(view.since.day) === number(today)), JSON.stringify(view.since));
  if (wrote) {
    const of = (group) => view.groups.find((one) => one.group === group);
    report.check("and counts what was undone, by group", of("abilities")?.undone >= 1 && of("fitness")?.undone >= 1 && (of("contracts")?.undone ?? 0) === moves, JSON.stringify(view.groups));
  } else {
    report.check("and that nothing was changed", view.groups.every((one) => one.changes === 0 && one.undone === 0), JSON.stringify(view.groups));
  }
  await open(app);
  await app.click(inDialog('.realistic-head [data-face="report"]'), "Report");
  await app.waitFor(inDialog(".realistic-report"), "the report");
  const groups = await app.js(`${DIALOG}.querySelectorAll(".realistic-report tr[data-group]").length`);
  report.check("the window has a line for each group", groups === 6, String(groups));
  await app.shot("realistic-report");
  await app.press("Escape");
  await app.waitFor(`!${DIALOG}`, "the window closed");
}
