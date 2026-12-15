"use client";

import { HomeScreen } from "@/components/home/home-screen";
import { toLookId } from "@/lib/character/looks";

import { useHomeActions, useHomeView, type HomeProps } from "./shared";

/**
 * H · Camp by the castle, G's scene with F's tabs (chosen, DECISIONS L7). Since step 21 this is the game's own home
 * (`HomeScreen`, `src/components/home/home-screen.tsx`) drawing the lab's sample, so the lab and the game can't drift
 * apart; its look arrows and the adventurer cycle the lab's look. Its buttons stay in the lab: a mode's button shows
 * where it would go, and the stats open the game's modal with this browser's history.
 */
export function CampMixHome(props: HomeProps) {
  const { s, locale, reduced, look } = props;
  const v = useHomeView(props);
  const { play, stats, setLocale, setLook } = useHomeActions();
  return (
    <HomeScreen
      puzzleNumber={s.puzzleNumber}
      modes={s.modes}
      locale={locale}
      dict={v.dict}
      reduced={reduced}
      lookId={toLookId(look.id)}
      look={look}
      playHref={(mode) => `/play/${mode}`}
      onPlay={(mode, e) => {
        e.preventDefault();
        play(mode);
      }}
      onStats={() => stats()}
      onLocale={setLocale}
      onLook={setLook}
    />
  );
}
