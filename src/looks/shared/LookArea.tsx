import "./looks.css"

import type { ReactNode } from "react"

import { useTheme } from "next-themes"
import { useTranslation } from "react-i18next"

import type { LookDefinition } from "./types"
import { useMediaQuery } from "./useMediaQuery"

interface LookAreaProps {
  look: LookDefinition
  children: ReactNode
}

/**
 * The plugin's area in a look: the look's colours for light or dark, the centred content box.
 * Every style of the looks hangs on #oiaa-look, so OIAA's theme CSS and wordpress-overrides.css,
 * which reach into the plugin with element and #oiaa-meetings-root selectors, cannot outrank it.
 */
export function LookArea({ look, children }: LookAreaProps) {
  const { i18n } = useTranslation()
  const { forcedTheme, resolvedTheme } = useTheme()
  const deviceDark = useMediaQuery("(prefers-color-scheme: dark)")
  // next-themes knows the device's mode only after its first effect
  const mode = forcedTheme ?? resolvedTheme ?? (deviceDark ? "dark" : "light")

  return (
    <div
      id="oiaa-look"
      className="oiaa"
      data-look={look.id}
      data-mode={mode === "dark" ? "dark" : "light"}
      dir={i18n.dir(i18n.language)}
    >
      <div className="wrap">{children}</div>
    </div>
  )
}
