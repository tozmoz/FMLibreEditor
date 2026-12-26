// Freezing by attribute: rules for single values of a player, given in the dialog and by command, held against what the
// probe changes as the game would; the lock in his profile, the list of all freezes, and a day that is over refused.
// What the probe or a rule changed is written back.
import { SHOWN, sleep } from "../lib/app.mjs";
import { clubPlayers, topClubs } from "../lib/witness.mjs";

export const name = "freezer";
export const writes = true;

/** Long enough for the app's hold, every 2 s, to have looked at what the probe changed. */
const HOLD = 6000;

/** The dialog that a player's name in a club's squad opens. */
const POPUP = `document.querySelector(".modal-backdrop .profile.popup")`;
const RULES = `document.querySelector(".freeze-rules-dialog")`;
const LIST = `document.querySelector(".freezes-dialog")`;

const PACE = "attribute.pace";
const FINISHING = "attribute.finishing";
const STAMINA = "attribute.stamina";
const FIELDS = [PACE, FINISHING, STAMINA];

/** Picks `value` in the select `select` (an expression), as a click on an option would. */
const pick = (app, select, value) =>
  app.js(`(() => {
    const select = ${select};
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(select, ${JSON.stringify(value)});
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);

export async function run({ app, report, probe }) {
  const read = (uid, field) => probe.get("player", uid, [field])[field];
  // A first-team player of a well known club with no freeze of any kind, and room to move his pace both ways.
  const held = new Set((await app.must("freezes")).map((row) => row.uid));
  let club = null;
  let player = null;
  for (const candidate of (await topClubs(app, 6)).slice(3)) {
    for (const one of await clubPlayers(app, candidate, 8)) {
      if (held.has(one.uid)) continue;
      const values = probe.get("player", one.uid, FIELDS);
      if (values[PACE] >= 30 && values[PACE] <= 80 && values[FINISHING] <= 80 && values[STAMINA] >= 30) {
        [club, player] = [candidate, one];
        break;
      }
    }
    if (player) break;
  }
  if (!player) {
    report.skip("freezing by attribute", "no player with room to move his values both ways");
    return;
  }
  const { uid } = player;
  const before = probe.get("player", uid, FIELDS);
  report.note(`witness: ${player.name} (${uid}), ${JSON.stringify(before)}`);
  const rules = () => app.must("attribute_rules", { entity: "player", uid });
  const set = (fields, hold, until = null) => ({ entity: "player", uids: [uid], fields, hold, until });

  try {
    await app.openClub(club.name, club.uid);
    await app.click(`[...document.querySelectorAll(".profile-tabs [role=tab]")].filter(${SHOWN})[1]`, "the Squad tab");
    await app.waitFor(`document.querySelector(".squad-tab tbody .squad-name button.name-link")`, "the squad's names", 30000);
    const link = `[...document.querySelectorAll(".squad-tab tbody .squad-name button.name-link")]
      .find((button) => button.textContent === ${JSON.stringify(player.name)})`;
    if (!(await app.js(`!!${link}`))) {
      report.skip("freezing by attribute", `${player.name} is not in the team the Squad tab shows first`);
      return;
    }
    await app.click(link, `the name ${player.name}`);
    await app.waitFor(`${POPUP} && ${POPUP}.getAttribute("aria-busy") === "false"`, "his profile", 30000);
    await app.profileTab("Attributes");

    // (a) Pace, "Does not get worse", through the dialog.
    await app.click(`${POPUP}.querySelector(".freeze-by-attribute")`, "By attribute…");
    await app.waitFor(`${RULES}?.querySelector('select[name="value"] option[value="field:${PACE}"]')`, "the dialog");
    await pick(app, `${RULES}.querySelector('select[name="value"]')`, `field:${PACE}`);
    await app.click(`${RULES}.querySelector(".freeze-apply")`, "Freeze");
    await app.waitFor(`${RULES}.querySelector('.freeze-rules tr[data-field="${PACE}"]')`, "the rule in the table", 10000);
    const said = await app.js(`${RULES}.querySelector(".mass-result").textContent`);
    report.check("the dialog freezes Pace and says so", said === "1 value frozen", said);
    await app.shot("freezer-dialog");
    await app.click(`${RULES}.querySelector(".mass-close")`, "Close");
    await app.waitFor(`!${RULES}`, "the dialog to close", 5000);

    probe.set("player", uid, PACE, before[PACE] - 10);
    await sleep(HOLD);
    report.check("puts back a pace the game lowered", read(uid, PACE) === before[PACE], `reads ${read(uid, PACE)}`);
    const raised = before[PACE] + 10;
    probe.set("player", uid, PACE, raised);
    await sleep(HOLD);
    report.check("leaves a pace the game raised", read(uid, PACE) === raised, `reads ${read(uid, PACE)}`);
    probe.set("player", uid, PACE, before[PACE]);
    await sleep(HOLD);
    report.check("and keeps what he gained", read(uid, PACE) === raised, `lowered to ${before[PACE]}, reads ${read(uid, PACE)}`);

    // (c) The lock after Pace in his profile.
    const lock = `[...${POPUP}.querySelectorAll(".ratings .stat")]
      .find((row) => row.querySelector("dt").textContent === "Pace")?.querySelector(".rule-lock")`;
    await app.waitFor(lock, "the lock on Pace", 10000).catch(() => {});
    const tip = await app.js(`${lock}?.dataset.tip ?? ""`);
    report.check("a lock marks Pace in his profile", tip === "Does not get worse", tip);
    const locks = await app.js(`${POPUP}.querySelectorAll(".rule-lock").length`);
    report.check("and no other value", locks === 1, `${locks} locks`);
    await app.shot("freezer-lock");
    await app.press("Escape");
    await app.waitFor(`!${POPUP}`, "the profile to close", 5000);

    // (b) By command: "Stays the same" and "At most".
    await app.must("set_attribute_rules", set([FINISHING], { kind: "exact" }));
    probe.set("player", uid, FINISHING, before[FINISHING] + 10);
    await sleep(HOLD);
    report.check("an exact rule takes a raise back", read(uid, FINISHING) === before[FINISHING], `reads ${read(uid, FINISHING)}`);

    const shown = async () => (await app.must("player_details", { uid })).attributes.stamina.value;
    const most = (await shown()) - 2;
    await app.must("set_attribute_rules", set([STAMINA], { kind: "limits", least: null, most }));
    const now = await shown();
    report.check("a most below what he has brings it down at once", now === most, `at most ${most}, shows ${now}`);

    // (d) The list of all freezes.
    await app.click(`document.querySelector(".settings-toggle")`, "the settings menu");
    const item = `[...document.querySelectorAll(".settings-menu [role=menuitem]")].find((b) => b.textContent.trim() === "Freezes…")`;
    await app.waitFor(item, "Freezes… in the menu");
    await app.click(item, "Freezes…");
    const row = `${LIST}?.querySelector('tr[data-kind="rules"][data-uid="${uid}"]')`;
    await app.waitFor(row, "his row", 10000);
    const text = await app.js(`${row}.textContent`);
    report.check(
      "the list names him with his rules",
      text.includes(player.name) && text.includes("Pace: does not get worse") &&
        text.includes("Finishing: stays ") && text.includes(`Stamina: at most ${most}`),
      text,
    );
    await app.shot("freezer-list");
    await app.click(`${row}.querySelector('button[aria-label^="Unfreeze "]')`, "his ×");
    await app.waitFor(`!${row}`, "his row to go", 10000);
    report.check("× takes his rules away", (await rules()).length === 0);
    await app.click(`${LIST}.querySelector(".mass-close")`, "Close");
    await app.waitFor(`!${LIST}`, "the list to close", 5000);
    probe.set("player", uid, PACE, before[PACE]);
    await sleep(HOLD);
    report.check("then nothing holds the value", read(uid, PACE) === before[PACE], `reads ${read(uid, PACE)}`);

    // (e) A day that is over.
    const { gameDate } = await app.must("current_connection");
    if (!gameDate) {
      report.skip("refuses a day that is over", "the game's date is not known here");
    } else {
      const day = new Date(Date.UTC(gameDate.year, gameDate.month - 1, gameDate.day - 1));
      const yesterday = { year: day.getUTCFullYear(), month: day.getUTCMonth() + 1, day: day.getUTCDate() };
      const refused = await app.invoke("set_attribute_rules", set([PACE], { kind: "keep" }, yesterday));
      report.check("refuses a rule until yesterday", !refused.ok && refused.error.code === "freezer.until",
        JSON.stringify(refused));
    }
  } finally {
    await app.invoke("set_attribute_rules", set(FIELDS, null));
    for (const field of FIELDS) probe.set("player", uid, field, before[field]);
    const after = probe.get("player", uid, FIELDS);
    report.check("his values written back", FIELDS.every((field) => after[field] === before[field]), JSON.stringify(after));
    await app.press("Escape");
  }
}
