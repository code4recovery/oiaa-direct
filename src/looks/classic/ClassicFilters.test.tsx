import "@/i18n"

import { act } from "react"
import { createRoot } from "react-dom/client"
import {
  createMemoryRouter,
  RouterProvider,
} from "react-router"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import { ListPage } from "@/looks/shared/ListPage"
import type { MeetingsListResult } from "@/looks/shared/types"
import {
  getCurrentDay,
  getCurrentTimeFrame,
} from "@/utils/filter-utils"

import { classic } from "@/looks/classic"

// A few of the meeting service's filters; facetsFail makes it not answer
const facets = vi.hoisted(() => ({ fail: false }))
vi.mock("@/hooks/useFacets", () => {
  const some = { types: { O: "Open", C: "Closed" }, formats: { B: "Big Book", D: "Discussion" }, features: {}, communities: {}, languages: {} }
  return {
    useFacets: () => ({ scheduledFacets: some, unscheduledFacets: some, error: facets.fail, retry: () => undefined }),
  }
})

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// The data router makes a fetch Request for each navigation; jsdom's AbortSignal is not the one Node's Request
// accepts, so the signal is left out here (as in shared/ListPage.test.tsx).
const NodeRequest = globalThis.Request
class TestRequest extends NodeRequest {
  constructor(input: RequestInfo | URL, init: RequestInit = {}) {
    super(input, { ...init, signal: undefined })
  }
}

const none: MeetingsListResult = { meetings: [], loadFailed: false }

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>
let router: ReturnType<typeof createMemoryRouter>

/** jsdom has no matchMedia: a phone matches "(max-width: 767px)", a computer does not */
const screen = (phone: boolean) => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: phone && query.includes("max-width"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

const settle = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

const start = async (phone = false, address = "/") => {
  screen(phone)
  router = createMemoryRouter(
    [
      { path: "/", element: <ListPage look={classic} list={Promise.resolve(none)} /> },
      { path: "/group-info/:slug", element: <p className="meeting">meeting</p> },
    ],
    { initialEntries: [address] }
  )
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await Promise.resolve()
  })
  await settle()
}

const go = async (to: string | number) => {
  await act(async () => {
    await router.navigate(to as string)
    await Promise.resolve()
  })
  await settle()
}

const must = <T,>(element: T | null, selector: string): T => {
  if (element === null) throw new Error(`No ${selector}`)
  return element
}
const find = (selector: string) => must(container.querySelector<HTMLElement>(selector), selector)
const selects = () => [...container.querySelectorAll<HTMLSelectElement>(".cl-sel select")]
const radios = () => [...container.querySelectorAll<HTMLInputElement>('.cl-line input[type="radio"]')]
const chip = (label: string) =>
  [...container.querySelectorAll<HTMLButtonElement>("button.cl-chip")].find((button) => button.textContent === label)
const address = () => router.state.location.search
const click = async (element: HTMLElement | undefined) => {
  await act(async () => {
    element?.click()
    await Promise.resolve()
  })
  await settle()
}
const choose = async (index: number, value: string) => {
  await act(async () => {
    const element = selects()[index]
    element.value = value
    element.dispatchEvent(new Event("change", { bubbles: true }))
    await Promise.resolve()
  })
  await settle()
}

beforeEach(() => {
  vi.stubGlobal("Request", TestRequest)
  vi.stubGlobal("scrollTo", () => undefined)
  facets.fail = false
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  container.remove()
  router.dispose()
  vi.unstubAllGlobals()
})

describe("Classic's filter column, from 768px", () => {
  test("beside the list, in the old page's order: search, Scheduled and Ongoing, day and time, the groups, the zone", async () => {
    await start()
    const layout = find(".layout--own")
    expect([...layout.children].map((part) => part.className)).toEqual(["main", "cl-side"])
    expect([...find(".cl-panel").children].map((part) => part.className || part.getAttribute("role"))).toEqual([
      "cl-line",
      "cl-fields",
      "group",
      "group",
      "cl-zone",
    ])
    expect(find(".cl-line [role=radiogroup]").getAttribute("aria-label")).toBe("Scheduled / Ongoing")
    expect(radios().map((radio) => radio.checked)).toEqual([true, false])
    // The groups have no heading drawn; a screen reader hears their names
    expect([...container.querySelectorAll(".cl-panel [role=group] h3.sr")].map((h) => h.textContent)).toEqual(["Meeting Type", "Formats"])
    expect(find(".cl-zone").textContent).toMatch(/^Your local time: /)
    // No button to open them: they are always there
    expect(container.querySelector(".cl-open")).toBeNull()
  })

  test("Clear Filters shows only while a filter is set, at the end of the Scheduled and Ongoing line", async () => {
    await start()
    expect(container.querySelector(".cl-clear")).toBeNull()
    await click(chip("Big Book"))
    expect(address()).toBe("?formats=B")
    expect(chip("Big Book")?.getAttribute("aria-pressed")).toBe("true")
    expect(find(".cl-line .cl-clear").textContent).toBe("Clear Filters")
    await click(find(".cl-clear"))
    expect(address()).toBe("")
    expect(container.querySelector(".cl-clear")).toBeNull()
  })

  test("Ongoing hides the day and the time", async () => {
    await start()
    await click(radios()[1])
    expect(address()).toBe("?scheduled=false")
    expect(radios().map((radio) => radio.checked)).toEqual([false, true])
    expect(selects()).toHaveLength(0)
  })

  test("the filters cannot be loaded: a small box with Retry in the groups' place; the rest still works", async () => {
    facets.fail = true
    await start()
    expect(find(".cl-warn--small p").textContent).toBe("Filters are temporarily unavailable. Please try again in a moment.")
    expect(container.querySelectorAll(".cl-panel [role=group]")).toHaveLength(0)
    expect(selects()).toHaveLength(2)
  })
})

describe("Classic's filters on a phone", () => {
  test("the search box, then the button; a tap opens the rest between the two", async () => {
    await start(true)
    const layout = find(".layout--own")
    expect([...layout.children].map((part) => part.className)).toEqual(["cl-side", "main"])
    expect([...find(".cl-filters").children].map((part) => part.className)).toEqual(["cl-search", "cl-panel", "cl-btn cl-btn--grey cl-open"])
    const button = must(container.querySelector<HTMLButtonElement>(".cl-open"), ".cl-open")
    expect(button.textContent).toBe("Filters")
    expect(button.getAttribute("aria-expanded")).toBe("false")
    expect(find(".cl-panel").hidden).toBe(true)
    await click(button)
    expect(button.getAttribute("aria-expanded")).toBe("true")
    expect(find(".cl-panel").hidden).toBe(false)
    // The button keeps its name open and closed
    expect(button.textContent).toBe("Filters")
  })

  test("while filters are set, the button shows how many", async () => {
    await start(true, "/?formats=B&formats=D")
    expect(find(".cl-open .cl-badge").textContent).toBe("2")
  })
})

describe("Back and Forward: every control of Classic shows the filter of the address, as the list does", () => {
  const today = getCurrentDay()
  const otherDay = today === "saturday" ? "sunday" : "saturday"
  const otherTimeFrame = getCurrentTimeFrame() === "night" ? "morning" : "night"

  test("the day and the time", async () => {
    await start()
    expect(selects().map((element) => element.value)).toEqual([today, getCurrentTimeFrame()])
    await choose(0, otherDay)
    await choose(1, otherTimeFrame)
    expect(selects().map((element) => element.value)).toEqual([otherDay, otherTimeFrame])
    await go(-1)
    expect(selects().map((element) => element.value)).toEqual([otherDay, getCurrentTimeFrame()])
    await go(-1)
    expect(address()).toBe("")
    expect(selects().map((element) => element.value)).toEqual([today, getCurrentTimeFrame()])
    await go(1)
    expect(selects().map((element) => element.value)).toEqual([otherDay, getCurrentTimeFrame()])
  })

  test("Scheduled and Ongoing", async () => {
    await start()
    await click(radios()[1])
    expect(radios().map((radio) => radio.checked)).toEqual([false, true])
    await go(-1)
    expect(radios().map((radio) => radio.checked)).toEqual([true, false])
    expect(selects()).toHaveLength(2)
    await go(1)
    expect(radios().map((radio) => radio.checked)).toEqual([false, true])
  })

  test("a filter of a group", async () => {
    await start()
    await click(chip("Discussion"))
    await click(chip("Open"))
    expect(address()).toBe("?formats=D&type=O")
    await go(-1)
    expect([chip("Discussion"), chip("Open")].map((b) => b?.getAttribute("aria-pressed"))).toEqual(["true", "false"])
    await go(-1)
    expect(chip("Discussion")?.getAttribute("aria-pressed")).toBe("false")
  })

  test("the search box", async () => {
    await start()
    await go("/?nameQuery=sober")
    await go("/?nameQuery=step")
    const box = () => must(container.querySelector<HTMLInputElement>(".cl-search input"), ".cl-search input")
    expect(box().value).toBe("step")
    await go(-1)
    expect(box().value).toBe("sober")
    await go(-1)
    expect(box().value).toBe("")
  })
})
