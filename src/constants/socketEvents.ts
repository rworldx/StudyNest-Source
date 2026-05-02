/**
 * Re-exports from the shared canonical source of truth.
 * All new event names go in shared/socketEvents.js — not here.
 *
 * The @shared alias is defined in vite.config.ts and tsconfig paths.
 */

// @ts-expect-error — CJS file resolved via @shared alias; TS can't see it but Vite handles it
import shared from '@shared/socketEvents.cjs';

export const SOCKET_EVENTS: Record<string, string> = shared.SOCKET_EVENTS;
