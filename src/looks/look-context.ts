import { createContext, useContext } from "react"

import { lookFor } from "@/looks/looks"
import type { LookDefinition } from "@/looks/shared/types"

/** The look every page of the app is drawn in (page-area.tsx's LooksProvider sets it). */
export const LookContext = createContext<LookDefinition>(lookFor(undefined))

/** The look the site's setting picked. */
export const useLook = () => useContext(LookContext)
