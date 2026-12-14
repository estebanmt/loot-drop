import { PuzzleUnavailable } from "@/components/game/puzzle-unavailable";
import { dictionary } from "@/i18n";
import { getLocale } from "@/i18n/server";

/** `/play/<anything but a mode>`: the puzzle isn't available, with both modes to choose from (a 404). */
export default async function PlayNotFound() {
  const dict = dictionary(await getLocale());
  return <PuzzleUnavailable state={{ reason: "mode" }} dict={dict} />;
}
