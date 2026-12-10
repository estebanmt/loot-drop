/**
 * Hand-edits a look's frames in place (frame coordinates, not box coordinates).
 *
 *   npx tsx scripts/adventurer-art/paint.ts docs/adventurers/rogue.json idle 3,4=H 5,6=o "walk 2,19=k" ...
 *   npx tsx scripts/adventurer-art/paint.ts docs/adventurers/rogue.json idle row19=..okko.okko..
 *   npx tsx scripts/adventurer-art/paint.ts docs/adventurers/rogue.json idle swap:o:k@0,19-12,20   (in a rectangle)
 *
 * A bare pose name sets the pose for the edits after it. Prints the edited frames.
 */
import { readFileSync, writeFileSync } from "node:fs";

const [file, ...args] = process.argv.slice(2);
const look = JSON.parse(readFileSync(file, "utf8"));
let pose = "idle";
const touched = new Set<string>();
const set = (x: number, y: number, c: string) => {
  const rows: string[] = look.frames[pose].rows;
  if (!rows[y] || x < 0 || x >= rows[y].length) throw new Error(`${pose} ${x},${y} is outside the frame`);
  rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1);
};
for (const arg of args.flatMap((a) => a.split(" "))) {
  let m: RegExpMatchArray | null;
  if (look.frames[arg]) pose = arg;
  else if ((m = arg.match(/^(-?\d+),(-?\d+)=(.)$/))) set(+m[1], +m[2], m[3]);
  else if ((m = arg.match(/^row(\d+)=(.+)$/))) {
    const rows: string[] = look.frames[pose].rows;
    if (m[2].length !== rows[+m[1]].length) throw new Error(`${pose} row ${m[1]}: ${m[2].length} wide, must be ${rows[+m[1]].length}`);
    rows[+m[1]] = m[2];
  } else if ((m = arg.match(/^swap:(.):(.)@(\d+),(\d+)-(\d+),(\d+)$/))) {
    const rows: string[] = look.frames[pose].rows;
    for (let y = +m[4]; y <= +m[6]; y++) for (let x = +m[3]; x <= +m[5]; x++) if (rows[y]?.[x] === m[1]) set(x, y, m[2]);
  } else throw new Error(`can't read "${arg}"`);
  touched.add(pose);
}
writeFileSync(file, JSON.stringify(look, null, 2) + "\n");
for (const p of touched) {
  const rows: string[] = look.frames[p].rows;
  console.log(`\n${p}\n     ${[...Array(rows[0].length)].map((_, i) => i % 10).join("")}`);
  rows.forEach((r, y) => console.log(`${String(y).padStart(3)}  ${r}`));
}
