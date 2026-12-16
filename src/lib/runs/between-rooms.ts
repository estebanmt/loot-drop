import type { RunView } from "./views";

/**
 * The room a run is waiting after (D88): that room has resolved and the next one hasn't started, so the player
 * hasn't gone on yet (or left before they did). Null when nothing waits: before room 1 starts, inside an open room,
 * or once the run is over (room 7 flows into the boss fight, D43).
 */
export function waitingAfter(run: Pick<RunView, "currentRoom" | "rooms">): number | null {
  const next = run.currentRoom;
  if (next === null || next < 2 || run.rooms[next - 1]?.status !== "pending") return null;
  const previous = run.rooms[next - 2].status;
  return previous === "pending" || previous === "open" ? null : next - 1;
}
