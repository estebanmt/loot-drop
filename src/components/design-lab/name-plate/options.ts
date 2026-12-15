/** The name-plate lab's options (shared by the server page and the client lab). */
export const PLATE_OPTIONS = ["plank", "ribbon", "scroll", "flat"] as const;
export type PlateOption = (typeof PLATE_OPTIONS)[number];
export const isPlateOption = (v: unknown): v is PlateOption => PLATE_OPTIONS.includes(v as PlateOption);
