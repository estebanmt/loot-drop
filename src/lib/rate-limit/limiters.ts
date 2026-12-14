import { GAME_CONFIG } from "@/config/game";

import { createMemoryLimiter } from "./memory";

/** The in-memory limiters of the read endpoints, one per kind and server instance (D34). */
export const searchLimiter = createMemoryLimiter(GAME_CONFIG.rateLimits.search);
export const readLimiter = createMemoryLimiter(GAME_CONFIG.rateLimits.reads);
export const healthLimiter = createMemoryLimiter(GAME_CONFIG.rateLimits.health);
