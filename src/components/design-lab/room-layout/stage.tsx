"use client";

import type { ReactNode } from "react";

import { RoomScene } from "@/components/scene/room-scene";
import type { StageFit } from "@/lib/viewport/geometry";

/** The lab's room: the game's `RoomScene` (step 13) with the adventurer idle beside the closed chest. */
export function PixelStage(props: { fit?: StageFit; anchor?: "center" | "bottom"; min?: number; overlay?: ReactNode; className?: string }) {
  return <RoomScene {...props} />;
}
