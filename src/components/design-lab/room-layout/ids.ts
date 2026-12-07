/** The room-layout lab's layout ids, shared by the server page and the client lab. */
export const LAYOUT_IDS = ["stacked", "overlay", "split", "card"] as const;
export type LayoutId = (typeof LAYOUT_IDS)[number];
export const isLayoutId = (v: unknown): v is LayoutId => typeof v === "string" && (LAYOUT_IDS as readonly string[]).includes(v);
