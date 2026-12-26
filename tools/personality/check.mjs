// Checks app/src/personality.ts against cases.csv: RootTourist's in-game edits on Steam build 26797085 (issue #273),
// one row per edit, with the eight values, the age, whether the player is a newgen, the level of the favourite club he
// plays for and the personality the game then showed. Run from the repository after `npm ci` in app/:
//
//   node tools/personality/check.mjs
//
// It needs no game. The TypeScript is turned into JavaScript with the interface's own compiler, so any Node will do.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "..", "..", "app");
const ts = createRequire(join(app, "package.json"))("typescript");
const source = readFileSync(join(app, "src", "personality.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { personalityType, typesFor, valuesFor } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

/** "Low Self-Belief" → "lowSelfBelief", the key personality.ts uses. */
const keyOf = (name) => {
  const words = name.split(/[^A-Za-z]+/).filter(Boolean);
  return words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join("");
};

const [header, ...lines] = readFileSync(join(here, "cases.csv"), "utf8").trim().split(/\r?\n/);
const columns = header.split(",");
let failed = 0;
for (const line of lines) {
  const row = Object.fromEntries(line.split(",").map((cell, i) => [columns[i], cell]));
  const n = (key) => Number(row[key]);
  const values = {
    determination: n("determination"),
    leadership: n("leadership"),
    ambition: n("ambition"),
    loyalty: n("loyalty"),
    pressure: n("pressure"),
    professionalism: n("professionalism"),
    sportsmanship: n("sportsmanship"),
    temperament: n("temperament"),
  };
  const player = { age: n("age"), newgen: row.newgen === "1", devotedClub: n("favourite_club_level") === 100 };
  const got = personalityType(values, player);
  const want = keyOf(row.personality_in_game);
  if (got !== want) {
    failed++;
    console.error(`${row.test}: the game showed ${want}, the rules give ${got}`);
  }
}
console.log(`${lines.length - failed} of ${lines.length} cases match`);

// The values the player builder gives for a type have the game call him that, wherever he starts from.
let missed = 0;
let tried = 0;
for (const age of [17, 28]) {
  for (const newgen of [false, true]) {
    const player = { age, newgen, devotedClub: false };
    for (const start of [1, 5, 10, 15, 20]) {
      const values = Object.fromEntries(
        ["determination", "leadership", "ambition", "loyalty", "pressure", "professionalism", "sportsmanship", "temperament"]
          .map((key) => [key, start]),
      );
      for (const type of typesFor(player)) {
        tried++;
        const found = valuesFor(type, values, player);
        if (found === null || personalityType(found, player) !== type) {
          missed++;
          console.error(`${type} at ${age}, newgen ${newgen}, from ${start}: ${JSON.stringify(found)}`);
        }
      }
    }
  }
}
console.log(`${tried - missed} of ${tried} wanted types reached`);
process.exit(failed === 0 && missed === 0 ? 0 : 1);
