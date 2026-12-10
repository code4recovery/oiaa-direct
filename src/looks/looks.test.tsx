import "@/i18n"

import { act, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import { NotConfigured } from "@/components/NotConfigured"

import {
  DEFAULT_LOOK,
  LOOK_IDS,
  lookFor,
  toLookId,
} from "./looks"
import {
  LooksProvider,
  PageArea,
} from "./page-area"

// Only the light-and-dark part of the plugin's provider (next-themes); Chakra's own CSS is not parsed by jsdom
vi.mock("@/components/ui/provider", async () => {
  const { ColorModeProvider } = await import("@/components/ui/color-mode")
  return { Provider: ColorModeProvider }
})

// React's act() needs this flag in a test environment
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe("the setting's value", () => {
  test("the four values of the WordPress setting, in its order, Classic the default", () => {
    expect(LOOK_IDS).toEqual(["classic", "full-cards", "join-panel", "reading"])
    expect(DEFAULT_LOOK).toBe("classic")
  })

  test("each value is kept; missing, empty, unknown or not text is the default", () => {
    for (const id of LOOK_IDS) expect(toLookId(id)).toBe(id)
    for (const value of [undefined, null, "", "Reading", " reading", "rows", "1", 4, {}]) {
      expect(toLookId(value), JSON.stringify(value)).toBe("classic")
    }
  })

  test("each value draws its look; the four looks are four different ones", () => {
    expect(lookFor("classic").id).toBe("classic")
    expect(lookFor("full-cards").id).toBe("full-cards")
    expect(lookFor("join-panel").id).toBe("join-panel")
    expect(lookFor("reading").id).toBe("reading")
    expect(lookFor(undefined)).toBe(lookFor("classic"))
  })
})

describe("a page in the site's look", () => {
  let container: HTMLDivElement
  let unmount: () => void

  let deviceDark = false
  const mount = async (look?: unknown, colorMode?: string, page?: ReactNode) => {
    container = document.createElement("div")
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(
        <LooksProvider look={look} defaultTheme={colorMode}>
          {page ?? <PageArea>{(drawn) => <p className="shown">{drawn.id}</p>}</PageArea>}
        </LooksProvider>
      )
      await Promise.resolve()
    })
    unmount = () => {
      act(() => {
        root.unmount()
      })
      container.remove()
      unmount = () => undefined
    }
  }
  const area = () => container.querySelector("#oiaa-look")

  beforeEach(() => {
    // jsdom has no matchMedia: a light device, unless a test makes it dark
    deviceDark = false
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: deviceDark && query === "(prefers-color-scheme: dark)",
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    }))
  })

  afterEach(() => {
    unmount()
    localStorage.clear()
    document.documentElement.className = ""
    vi.unstubAllGlobals()
  })

  test("the setting picks the look the page is drawn in", async () => {
    await mount("reading")
    expect(area()?.getAttribute("data-look")).toBe("reading")
    expect(container.querySelector(".shown")?.textContent).toBe("reading")
  })

  test("no setting (a site with older plugin PHP, or none saved): the default look", async () => {
    await mount(undefined)
    expect(area()?.getAttribute("data-look")).toBe(lookFor("classic").id)
  })

  test("Classic is always light: a dark device and the setting \"Color Mode\" on dark change nothing", async () => {
    deviceDark = true
    await mount("classic", "dark")
    expect(area()?.getAttribute("data-look")).toBe("classic")
    expect(area()?.getAttribute("data-mode")).toBe("light")
    // Nothing dark around the area either: the page's <html> is light (index.css draws .dark dark)
    expect(document.documentElement.classList.contains("light")).toBe(true)
    expect(document.documentElement.classList.contains("dark")).toBe(false)
  })

  test("the other three looks still follow \"Color Mode\" and the device", async () => {
    deviceDark = true
    for (const look of ["full-cards", "join-panel", "reading"]) {
      await mount(look, "dark")
      expect(area()?.getAttribute("data-mode"), look).toBe("dark")
      expect(document.documentElement.classList.contains("dark"), look).toBe(true)
      unmount()
      await mount(look, "system")
      expect(area()?.getAttribute("data-mode"), look).toBe("dark")
      unmount()
      deviceDark = false
      await mount(look, "system")
      expect(area()?.getAttribute("data-mode"), look).toBe("light")
      unmount()
      deviceDark = true
    }
  })

  test("a plugin with no API URL, in Classic: the old page's error box in the look's area", async () => {
    await mount("classic", undefined, <NotConfigured />)
    expect(area()?.getAttribute("data-look")).toBe("classic")
    expect(container.querySelector("#oiaa-look .wrap > .cl-warn p")?.textContent).toBe(
      "The meeting list isn't set up yet: no API URL in the plugin settings."
    )
  })

  test("nothing on the page chooses a look or a mode: no buttons, nothing stored, the address untouched", async () => {
    const before = window.location.href
    await mount("join-panel")
    expect(container.querySelectorAll("button, select")).toHaveLength(0)
    expect(localStorage.length).toBe(0)
    expect(window.location.href).toBe(before)
  })
})
