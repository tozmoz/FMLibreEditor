// Copy from players and Build a player, the two dialogs at the end of a player's Recipes menu, for an outfield player
// of one of the best known clubs. Copy from players: a team-mate picked by name, and the list of what would be written.
// Build a player: another ability, kind of player and strong foot, and the line that says what the result fits. Both
// close without writing; with --writes each is written, checked against what the game holds and undone.
import { SHOWN, VIS } from "../lib/app.mjs";
import { clubPlayers, topClubs } from "../lib/witness.mjs";
import { differences, MENU, menuItem } from "./recipes.mjs";

export const name = "shape";
export const writes = false;

const COPY = `document.querySelector(".clone-dialog")`;
const BUILD = `document.querySelector(".build-dialog")`;

export async function run({ app, report, writes: mayWrite }) {
  const club = (await topClubs(app, 5))[0];
  const squad = (await clubPlayers(app, club)).filter((p) => !p.positions.includes("gk"));
  const [player, source] = squad;
  const values = (uid = player.uid) => app.must("read_values", { entity: "player", uid });

  await app.openTab("Players");
  await app.setInput(`${VIS}(".search input")`, String(player.uid));
  const rows = `[...document.querySelectorAll("table.grid tbody tr")].filter(${SHOWN})`;
  await app.waitFor(`${rows}.length === 1 && ${rows}[0].textContent.includes(${JSON.stringify(player.name)})`, "his row");
  await app.click(`${rows}[0]`, "his row");
  const profile = `${VIS}(".profile:not(.popup)")`;
  await app.waitFor(`${profile} && ${profile}.getAttribute("aria-busy") === "false"`, "his profile", 30000);
  await app.profileTab("Attributes");
  const toggle = `${profile}.querySelector(".attribute-buttons .recipe-toggle")`;
  const open = async (label, dialog) => {
    await app.waitFor(`${toggle} && !${toggle}.disabled`, "the Recipes button");
    await app.click(toggle, "Recipes");
    await app.waitFor(`${MENU}.length > 0`, "the Recipes menu");
    await app.click(menuItem(label), label);
    await app.waitFor(dialog, label);
  };
  const close = async (dialog) => {
    await app.click(`${dialog}.querySelector(".mass-close")`, "closing the dialog");
    await app.waitFor(`!${dialog}`, "the dialog closed");
  };
  const writeAndUndo = async (dialog, what, check) => {
    const before = await values();
    await app.click(`${dialog}.querySelector(".mass-apply")`, what);
    await app.waitFor(`/written/.test(${dialog}.querySelector(".mass-result")?.textContent ?? "")`, "the outcome");
    await check(before, await values());
    await app.click(`${dialog}.querySelector(".mass-undo")`, "Undo");
    await app.waitFor(`/Undid/.test(${dialog}.querySelector(".mass-result")?.textContent ?? "")`, "the undo's outcome");
    const back = differences(before, await values());
    report.check(`${what}: Undo puts every value back`, back.length === 0, back.slice(0, 5).join("; "));
  };

  // Copy from players: a team-mate, picked by name.
  await open("Copy from players…", COPY);
  await app.setInput(`${COPY}.querySelector(".clone-pick input")`, source.name);
  const option = `[...(${COPY}.querySelectorAll(".scout-picker-list [role=option]"))].find((o) => o.querySelector(".name")?.textContent === ${JSON.stringify(source.name)})`;
  await app.waitFor(option, "the search's answer");
  await app.click(option, source.name);
  const listed = `[...${COPY}.querySelectorAll(".clone-preview tr[data-field]")].map((tr) => tr.dataset.field)`;
  await app.waitFor(`${COPY}.querySelector(".clone-preview") && ${listed}.length > 0`, "the preview");
  const fields = await app.js(listed);
  report.check(
    `Copy from players lists what ${source.name} would change for ${player.name}`,
    fields.length > 0 && fields.every((f) => /^(attribute\.|current_ability$|potential_ability$)/.test(f)),
    `${fields.length} values`,
  );
  await app.shot("shape-copy");
  if (mayWrite) {
    const from = await values(source.uid);
    await writeAndUndo(COPY, "Copy", async (before, after) => {
      const missed = fields.filter((f) => f.startsWith("attribute.") && after[f] !== from[f]);
      const others = differences(before, after, new Set(fields));
      report.check(
        "Copy writes his values and nothing else",
        missed.length === 0 && others.length === 0,
        [...missed, ...others].slice(0, 5).join("; "),
      );
    });
  }
  await close(COPY);

  // Build a player: another ability, kind of player and strong foot.
  await open("Build a player…", BUILD);
  await app.waitFor(`${BUILD}.querySelector(".build-fits")`, "the result", 30000);
  const ability = (await values()).current_ability === 120 ? 130 : 120;
  await app.setInput(`${BUILD}.querySelector("[name=ability]")`, ability);
  await app.setInput(`${BUILD}.querySelector("[name=type]")`, "physical");
  await app.setInput(`${BUILD}.querySelector("[name=foot]")`, "both");
  const fits = `${BUILD}.querySelector(".build-fits p")?.textContent ?? ""`;
  await app.waitFor(`${BUILD}.querySelector(".mass-apply:not([disabled])") && (${fits}).includes("${ability}")`, "the result for the new ability", 30000);
  const line = await app.js(fits);
  report.check("Build a player says what the result fits", /^Fits \d+ CA · from [\d,]+ players like him$/.test(line), line);
  await app.shot("shape-build");
  if (mayWrite) {
    await writeAndUndo(BUILD, "Apply", async (before, after) => {
      const others = differences(before, after).filter(
        (d) => !/^(attribute\.|position\.|current_ability|potential_ability)/.test(d),
      );
      report.check(
        "Build a player writes the ability, both feet and nothing but attributes and positions",
        after.current_ability === ability && after["attribute.left_foot"] === 100 && after["attribute.right_foot"] === 100 && others.length === 0,
        others.slice(0, 5).join("; ") || `CA ${after.current_ability}`,
      );
    });
  }
  await close(BUILD);
  await app.press("Escape");
}
