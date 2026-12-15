import {
  type ReactNode,
  useEffect,
} from "react"

import type { ColorModeProviderProps } from "@/components/ui/color-mode"
import { Provider } from "@/components/ui/provider"
import { LookContext, useLook } from "@/looks/look-context"
import { lookFor } from "@/looks/looks"
import { LookArea } from "@/looks/shared/LookArea"
import type { LookDefinition } from "@/looks/shared/types"
import { forgetOldJoins } from "@/utils/recent-joins"

type LooksProviderProps = ColorModeProviderProps & {
  /** The site's setting "Look" as it arrives (window.OIAA_CONFIG.look); anything unknown is the default look */
  look?: unknown
}

/**
 * The plugin's Chakra provider, and the look every page of the app is drawn in. The look is fixed for the
 * page's life: it comes from the site's setting, and nothing on the page changes it.
 * Used in place of <Provider> in entry-wordpress.tsx and root.tsx.
 */
export function LooksProvider({ look, ...props }: LooksProviderProps) {
  const drawn = lookFor(look)
  // A look that is always light (Classic) is light whatever "Color Mode" and the device say, and so is the page
  // around it: next-themes then never puts "dark" on <html> (index.css gives .dark a dark background)
  const light = drawn.alwaysLight ? { forcedTheme: "light" } : {}
  return (
    <LookContext.Provider value={drawn}>
      <Provider {...props} {...light} />
    </LookContext.Provider>
  )
}

/**
 * A page of the plugin in the site's look. When it opens, the Join presses older than three hours are erased from
 * this browser ("Return to a meeting", utils/recent-joins.ts); a browser that has none keeps nothing.
 */
export function PageArea({ children }: { children: (look: LookDefinition) => ReactNode }) {
  const look = useLook()
  useEffect(() => {
    forgetOldJoins()
    // A return from the browser's back-forward cache does not remount this page.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) forgetOldJoins()
    }
    window.addEventListener("pageshow", onShow)
    return () => {
      window.removeEventListener("pageshow", onShow)
    }
  }, [])
  return <LookArea look={look}>{children(look)}</LookArea>
}
