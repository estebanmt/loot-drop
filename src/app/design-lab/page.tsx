import Link from "next/link";

const LABS: { href: string; title: string; step?: number }[] = [
  { href: "/design-lab/art-style", title: "Art style (chosen: pixel art; kit at ?kit=1)", step: 10 },
  { href: "/design-lab/room-layout", title: "Room layout and HUD (chosen: A on phones, C on desktop)", step: 12 },
  { href: "/design-lab/chest", title: "Chest opening and item reveal (chosen: E, rays, spin and sparks)", step: 14 },
  { href: "/design-lab/boss", title: "Boss encounter (chosen: B, strike exchange)", step: 16 },
  { href: "/design-lab/result", title: "Result screen and character sheet (chosen: A, character sheet)", step: 18 },
  { href: "/design-lab/home", title: "Home screen and mode select", step: 20 },
  { href: "/design-lab/tiers", title: "Tier marks: tiers shown by more than colour", step: 26 },
  { href: "/design-lab/adventurers", title: "Adventurer looks (characters to choose from; docs/ADVENTURER_LOOKS_BRIEF.md)" },
  { href: "/design-lab/picker", title: "Character picker: where it lives", step: 28 },
  { href: "/design-lab/name-plate", title: "Character name plate: style and motion", step: 28 },
  { href: "/design-lab/room-advance", title: "A confirmation between rooms (chosen: A, in the input's place, with the glowing door)", step: 29 },
];

/** Index of the design labs (spec §10.2), dev only. */
export default function DesignLabIndex() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Design labs</h1>
      <ul className="list-disc space-y-1 pl-5">
        {LABS.map((lab) => (
          <li key={lab.href}>
            <Link href={lab.href} className="underline underline-offset-4">
              {lab.title}
            </Link>{" "}
            {lab.step && <span className="text-muted-foreground">(step {lab.step})</span>}
          </li>
        ))}
      </ul>
    </main>
  );
}
