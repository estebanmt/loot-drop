/** The picker lab's options (shared by the server page and the client lab). */
export const OPTION_IDS = ["a", "b", "c"] as const;
export type OptionId = (typeof OPTION_IDS)[number];
export const isOptionId = (v: unknown): v is OptionId => OPTION_IDS.includes(v as OptionId);
