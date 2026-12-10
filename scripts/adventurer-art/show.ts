/**
 * Prints a look's frames as text with column numbers, for hand-editing.
 *   npx tsx scripts/adventurer-art/show.ts docs/adventurers/rogue.json [pose ...]
 */
import { POSES, loadLook } from "./lib";

const [file, ...only] = process.argv.slice(2);
const look = loadLook(file);
for (const pose of only.length ? only : POSES) {
  const f = look.frames[pose];
  const w = f.rows[0].length;
  console.log(`\n${pose} (dx ${f.dx}, dy ${f.dy})`);
  console.log("     " + [...Array(w)].map((_, i) => i % 10).join(""));
  f.rows.forEach((r, y) => console.log(`${String(y).padStart(3)}  ${r}`));
}
