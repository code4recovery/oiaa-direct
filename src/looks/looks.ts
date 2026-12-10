import { classic } from "@/looks/classic"
import { fullCards } from "@/looks/full-cards"
import { joinPanel } from "@/looks/join-panel"
import { reading } from "@/looks/reading"
import type { LookDefinition } from "@/looks/shared/types"

/**
 * The looks a site can choose with the plugin's WordPress setting "Look" (option oiaa_look), in the order of
 * that setting. The value reaches the app as window.OIAA_CONFIG.look; outside WordPress (npm run dev) it is
 * VITE_LOOK, for example in a .env.local. Never from the page's address: every ?parameter of the list page is
 * sent to the meeting service as a filter.
 */
export const LOOK_IDS = ["classic", "full-cards", "join-panel", "reading"] as const

export type LookId = (typeof LOOK_IDS)[number]

/** A site that never saved the setting, or holds a value this build does not know, shows this look. */
export const DEFAULT_LOOK: LookId = "classic"

export const toLookId = (value: unknown): LookId =>
  LOOK_IDS.find((id) => id === value) ?? DEFAULT_LOOK

const LOOKS: Record<LookId, LookDefinition> = {
  classic,
  "full-cards": fullCards,
  "join-panel": joinPanel,
  reading,
}

/** The look for a value of the setting: missing, empty or unknown is the default. */
export const lookFor = (value: unknown): LookDefinition => LOOKS[toLookId(value)]
