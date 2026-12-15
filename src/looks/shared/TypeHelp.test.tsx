import "@/i18n"

import { readFileSync } from "node:fs"

import { act, useState } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import {
  createMemoryRouter,
  RouterProvider,
  StaticRouter,
} from "react-router"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import i18n from "@/i18n"
import { classic } from "@/looks/classic"
import { fullCards } from "@/looks/full-cards"
import { joinPanel } from "@/looks/join-panel"
import { reading } from "@/looks/reading"
import type {
  Meeting,
  RelatedGroupInfo,
} from "@/meetingTypes"

import { ListPage } from "./ListPage"
import { LookArea } from "./LookArea"
import type {
  LookDefinition,
  MeetingsListResult,
} from "./types"

// The meeting service's filters, in its order (Closed before Open); a test can offer fewer types, other formats,
// or make it fail
const facets = vi.hoisted(() => ({ fail: false, types: {} as Record<string, string>, formats: {} as Record<string, string> }))
vi.mock("@/hooks/useFacets", () => ({
  useFacets: () => {
    const [failed, setFailed] = useState(facets.fail)
    const some = { types: facets.types, formats: facets.formats, features: {}, communities: {}, languages: {} }
    return {
      scheduledFacets: some,
      unscheduledFacets: some,
      error: failed ? new Error("no answer") : undefined,
      retry: () => {
        setFailed(false)
      },
    }
  },
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// The data router makes a fetch Request for each navigation; jsdom's AbortSignal is not the one Node's Request
// accepts, so the signal is left out here (as in shared/ListPage.test.tsx).
const NodeRequest = globalThis.Request
class TestRequest extends NodeRequest {
  constructor(input: RequestInfo | URL, init: RequestInit = {}) {
    super(input, { ...init, signal: undefined })
  }
}

const OPEN = "Anyone may attend."
const CLOSED = "Only for people who have a drinking problem, or a desire to stop drinking."
const LOOKS: LookDefinition[] = [classic, fullCards, joinPanel, reading]

const none: MeetingsListResult = { meetings: [], loadFailed: false }

let container: HTMLDivElement | undefined
let root: ReturnType<typeof createRoot> | undefined
let router: ReturnType<typeof createMemoryRouter> | undefined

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

/** The list page of a look, with its filters */
const start = async (look: LookDefinition, phone = false, data = none) => {
  screen(phone)
  const list = <ListPage look={look} list={Promise.resolve(data)} />
  router = createMemoryRouter([{ path: "/", element: <LookArea look={look}>{list}</LookArea> }])
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
  const page = router
  await act(async () => {
    root?.render(<RouterProvider router={page} />)
    await Promise.resolve()
  })
  await settle()
}

const area = () => {
  if (!container) throw new Error("Nothing drawn")
  return container
}
const click = async (element: Element | null | undefined) => {
  if (!(element instanceof HTMLElement)) throw new Error("Nothing to click")
  await act(async () => {
    element.click()
    await Promise.resolve()
  })
  await settle()
}
/** The filter buttons, by their words */
const chip = (label: string) =>
  [...area().querySelectorAll<HTMLButtonElement>("button[aria-pressed]")].find((button) => button.textContent === label)
/** The lines under the Meeting Type buttons: the bold word, then the sentence */
const lines = () =>
  [...area().querySelectorAll(".f-help p, .cl-type-help p")].map((line) => [
    line.querySelector("strong")?.textContent,
    line.querySelector("span")?.textContent,
  ])
/** Hidden while a closed section or panel holds it */
const hidden = (element: Element | null | undefined) => !element || element.closest("[hidden]") !== null
/** The name of the filter group around an element: its role="group", or on a phone its section's button */
const groupName = (element: Element | null) => {
  const group = element?.closest('[role="group"]')
  if (group) return group.getAttribute("aria-label") ?? document.getElementById(group.getAttribute("aria-labelledby") ?? "")?.textContent
  return element?.closest(".fsec")?.querySelector(".fsec-h")?.textContent
}
/** The words a screen reader reads after a button's name */
const description = (button: Element | undefined) => {
  const id = button?.getAttribute("aria-describedby")
  return id ? document.getElementById(id)?.textContent : undefined
}

const openPanel = async (look: LookDefinition, phone: boolean) => {
  if (phone || look === reading) await click(area().querySelector(".cl-open, .f-more"))
}

const openTypeSection = async (look: LookDefinition, phone: boolean) => {
  if (phone && look !== classic) {
    const section = [...area().querySelectorAll(".fsec-h")].find((head) => head.textContent === i18n.t("filter_meeting_type"))
    await click(section)
  }
}

const openFilters = async (look: LookDefinition, phone: boolean) => {
  await openPanel(look, phone)
  await openTypeSection(look, phone)
}

beforeEach(() => {
  vi.stubGlobal("Request", TestRequest)
  vi.stubGlobal("scrollTo", () => undefined)
  facets.fail = false
  facets.types = { C: "Closed", O: "Open" }
  facets.formats = { B: "Big Book", D: "Discussion" }
})

/** Take the page away (also between the looks of one test) */
const stop = () => {
  if (root) {
    const drawn = root
    act(() => {
      drawn.unmount()
    })
  }
  container?.remove()
  router?.dispose()
  root = undefined
  container = undefined
  router = undefined
}

afterEach(async () => {
  stop()
  vi.unstubAllGlobals()
  await i18n.changeLanguage("en")
})

describe("under the Meeting Type filter: what Open and Closed mean", () => {
  for (const look of LOOKS) {
    for (const phone of [false, true]) {
      test(`${look.id}${phone ? " on a phone" : ""}: one line under each button, the word in bold, always in view once the filters are open`, async () => {
        await start(look, phone)
        // Reading and phones keep the buttons behind "Filters": the lines are with them
        const behindFilters = phone || look === reading
        expect(hidden(area().querySelector(".f-help, .cl-type-help"))).toBe(behindFilters)
        await openFilters(look, phone)
        expect(lines()).toEqual([
          ["Closed", CLOSED],
          ["Open", OPEN],
        ])
        const help = area().querySelector(".f-help, .cl-type-help")
        expect(hidden(help)).toBe(false)
        expect(description(chip("Open"))).toBe(OPEN)
        expect(description(chip("Closed"))).toBe(CLOSED)
        // In the Meeting Type group, after its buttons; nothing to click in them
        expect(groupName(help)).toBe("Meeting Type")
        expect(groupName(chip("Open") ?? null)).toBe("Meeting Type")
        expect(help?.compareDocumentPosition(chip("Open") as Node)).toBe(Node.DOCUMENT_POSITION_PRECEDING)
        expect(help?.querySelectorAll("button, a, input, [tabindex]")).toHaveLength(0)
      })
    }
  }

  test.each([false, true])("choosing a type keeps focus and its description (phone %s)", async (phone) => {
    for (const look of LOOKS) {
      await start(look, phone)
      await openFilters(look, phone)
      expect(chip("Big Book")?.hasAttribute("aria-describedby"), look.id).toBe(false)
      const closed = chip("Closed")
      closed?.focus()
      await click(closed)
      expect(document.activeElement, look.id).toBe(chip("Closed"))
      expect(chip("Closed")?.getAttribute("aria-pressed"), look.id).toBe("true")
      expect(description(chip("Closed")), look.id).toBe(CLOSED)
      stop()
    }
  })

  test.each([
    ["O", "Open", OPEN, "Closed"],
    ["C", "Closed", CLOSED, "Open"],
  ])("only %s offered: a line only for the button that shows", async (code, label, text, absent) => {
    facets.types = { [code]: label }
    for (const look of LOOKS) {
      await start(look)
      await openFilters(look, false)
      expect(chip(absent), look.id).toBeUndefined()
      expect(description(chip(label)), look.id).toBe(text)
      expect(lines(), look.id).toEqual([[label, text]])
      stop()
    }
  })

  test("a type the plugin has no words for: its button, no line", async () => {
    facets.types = { C: "Closed", X: "Other" }
    await start(fullCards)
    expect(chip("Other")).toBeDefined()
    expect(chip("Other")?.hasAttribute("aria-describedby")).toBe(false)
    expect(lines()).toEqual([["Closed", CLOSED]])
  })

  test("another group's button with the code O or C: no line, on a phone too", async () => {
    facets.formats = { C: "Candlelight", O: "Outdoor" }
    for (const look of LOOKS) {
      for (const phone of [false, true]) {
        await start(look, phone)
        await openPanel(look, phone)
        for (const section of phone && look !== classic ? area().querySelectorAll(".fsec-h") : []) await click(section)
        expect(hidden(chip("Candlelight")), look.id).toBe(false)
        expect(chip("Candlelight")?.hasAttribute("aria-describedby"), look.id).toBe(false)
        expect(chip("Outdoor")?.hasAttribute("aria-describedby"), look.id).toBe(false)
        expect(lines(), look.id).toEqual([
          ["Closed", CLOSED],
          ["Open", OPEN],
        ])
        stop()
      }
    }
  })

  test("the filters cannot be loaded: no buttons, no lines; once they load, the lines", async () => {
    facets.fail = true
    for (const look of LOOKS) {
      for (const phone of [false, true]) {
        await start(look, phone)
        await openPanel(look, phone)
        expect(area().textContent, look.id).toContain("Filters are temporarily unavailable.")
        expect(chip("Open"), look.id).toBeUndefined()
        expect(chip("Closed"), look.id).toBeUndefined()
        expect(lines(), look.id).toEqual([])
        await click(area().querySelector('[role="alert"] button'))
        await openTypeSection(look, phone)
        expect(hidden(chip("Closed")), look.id).toBe(false)
        expect(description(chip("Closed")), look.id).toBe(CLOSED)
        expect(description(chip("Open")), look.id).toBe(OPEN)
        stop()
      }
    }
  })

  test("Persian: the button's word and the sentence in every look, inside the area that is right to left", async () => {
    await i18n.changeLanguage("fa")
    for (const look of LOOKS) {
      await start(look, true)
      await openFilters(look, true)
      expect(lines()).toEqual([
        ["بسته", i18n.t("type_help.C")],
        ["باز", i18n.t("type_help.O")],
      ])
      expect(description(chip("باز"))).toBe(i18n.t("type_help.O"))
      expect(description(chip("بسته"))).toBe(i18n.t("type_help.C"))
      const detail = page(look, meeting({ type: "C" })).querySelector(".fact-help, .cl-type-help span")
      expect(detail?.textContent).toBe(i18n.t("type_help.C"))
      for (const part of [chip("باز"), area().querySelector(".f-help span, .cl-type-help span"), detail]) {
        expect(part?.closest("[dir]")?.getAttribute("dir"), look.id).toBe("rtl")
      }
      stop()
    }
  })

  test("nothing is stored", async () => {
    await start(fullCards)
    expect(lines()).toHaveLength(2)
    await click(chip("Open"))
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })
})

// The tests run in Los Angeles (TZ=America/Los_Angeles npm test)
const meeting = (fields: Partial<Meeting>): Meeting =>
  ({
    slug: "m",
    name: "M",
    rtc: "",
    type: undefined,
    formats: ["D"],
    features: [],
    communities: [],
    languages: ["en"],
    conference_url: "https://us02web.zoom.us/j/670382735",
    ...fields,
  }) as Meeting
const groupOf = (one: Meeting): RelatedGroupInfo => ({ groupInfo: { _id: "g", name: "G" }, groupMeetings: [one] })

const page = (look: LookDefinition, one: Meeting) => {
  const box = document.createElement("div")
  box.innerHTML = renderToStaticMarkup(
    <StaticRouter location="/">
      <LookArea look={look}>
        <look.MeetingPage meeting={one} group={groupOf(one)} />
      </LookArea>
    </StaticRouter>
  )
  return box
}

describe("a meeting's own page: the line that fits its type", () => {
  for (const look of [fullCards, joinPanel, reading]) {
    test(`${look.id}: beside the type in "Meeting Details", and only there`, () => {
      for (const [type, words, text] of [
        ["O", "Open", OPEN],
        ["C", "Closed", CLOSED],
      ] as const) {
        const box = page(look, meeting({ type }))
        const facts = [...box.querySelectorAll(".fact")]
        const typeRow = facts.find((fact) => fact.querySelector("dt")?.textContent === "Meeting Type")
        expect(typeRow?.querySelector("dd")?.textContent, look.id).toBe(`${words}${text}`)
        expect([...box.querySelectorAll(".fact-help")].map((help) => help.textContent), look.id).toEqual([text])
        expect(typeRow?.querySelector(".fact-help"), look.id).not.toBeNull()
      }
    })
  }

  test("classic: under the tags, the word in bold, then the sentence", () => {
    const box = page(classic, meeting({ type: "C" }))
    const card = box.querySelector("article")
    expect([...(card?.children ?? [])].map((part) => part.className).slice(-2)).toEqual(["cl-tags", "cl-type-help"])
    expect([...box.querySelectorAll(".cl-type-help p")].map((line) => [line.querySelector("strong")?.textContent, line.textContent])).toEqual([
      ["Closed", `Closed ${CLOSED}`],
    ])
  })

  test("no type, or a type that is not Open or Closed: no line, whatever the translations hold under its code", () => {
    for (const look of LOOKS) {
      expect(page(look, meeting({ type: "O" })).textContent, look.id).toContain(OPEN)
      for (const type of [undefined, "", [], "X", "__proto__"]) {
        const box = page(look, meeting({ type } as Partial<Meeting>))
        expect(box.querySelector(".fact-help, .cl-type-help"), look.id).toBeNull()
        expect(box.textContent, look.id).not.toContain(OPEN)
        expect(box.textContent, look.id).not.toContain(CLOSED)
      }
    }
  })

  test("a format, feature, community or language with the code O or C: no line", () => {
    for (const look of LOOKS) {
      const box = page(look, meeting({ formats: ["O"], features: ["C"], communities: ["O"], languages: ["C"] } as unknown as Partial<Meeting>))
      // Its tags are there, with the code as their word
      expect([...box.querySelectorAll("li, dd")].filter((tag) => tag.textContent === "O").length, look.id).toBeGreaterThan(0)
      expect(box.querySelector(".fact-help, .cl-type-help"), look.id).toBeNull()
      expect(box.textContent, look.id).not.toContain(OPEN)
      expect(box.textContent, look.id).not.toContain(CLOSED)
    }
  })

  test("the list's cards keep their type labels without the definitions shown in the filters", async () => {
    for (const look of LOOKS) {
      const meetings = [meeting({ type: "O" }), meeting({ slug: "n", type: "C" })]
      await start(look, false, { meetings, loadFailed: false })
      expect(lines(), look.id).toHaveLength(2)
      const cards = area().querySelectorAll(".main article")
      expect(cards, look.id).toHaveLength(2)
      expect(cards[0].textContent, look.id).toContain("Open")
      expect(cards[1].textContent, look.id).toContain("Closed")
      for (const card of cards) {
        expect(card.textContent, look.id).not.toContain(OPEN)
        expect(card.textContent, look.id).not.toContain(CLOSED)
      }
      stop()
    }
  })
})

// The stylesheets as text (Vitest hands a test an empty stylesheet, even with ?raw)
const stylesheet = (path: string) => readFileSync(new URL(path, import.meta.url), "utf-8")
const sharedCss = stylesheet("./looks.css")
const classicCss = stylesheet("../classic/classic.css")
const fullCardsCss = stylesheet("../full-cards/full-cards.css")
const joinPanelCss = stylesheet("../join-panel/join-panel.css")
const readingCss = stylesheet("../reading/reading.css")

/** The declarations of every rule whose selector names the class, at any level of the stylesheet */
const declarations = (css: string, className: string) =>
  [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)]
    .filter(([, selector]) => new RegExp(`\\.${className}(?![\\w-])`).test(selector))
    .map(([, , body]) => body)
    .join(";")

/** A custom property's colour in a rule of a stylesheet */
const colourIn = (css: string, selector: string, name: string) => {
  const start = css.indexOf(`${selector} {`)
  const body = css.slice(start, css.indexOf("}", start))
  const value = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(body)?.[1]
  if (start < 0 || !value) throw new Error(`No ${name} in ${selector}`)
  return value
}

/** WCAG's contrast ratio of two colours #rrggbb */
const contrast = (a: string, b: string) => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const c = parseInt(hex.slice(at, at + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe("how the lines are drawn", () => {
  test("long words can break in the space available on a phone, including inside the label and description", async () => {
    const style = document.createElement("style")
    style.textContent = [sharedCss, classicCss, fullCardsCss, joinPanelCss, readingCss].join("\n")
    document.head.append(style)
    try {
      for (const look of LOOKS) {
        await start(look, true)
        await openFilters(look, true)
        const filterText = area().querySelectorAll(".f-help :is(strong, span), .cl-type-help :is(strong, span)")
        const detailText = page(look, meeting({ type: "C" })).querySelectorAll(".fact-help, .cl-type-help :is(strong, span)")
        expect(filterText).toHaveLength(4)
        expect(detailText).toHaveLength(look === classic ? 2 : 1)
        for (const element of [...filterText, ...detailText]) {
          expect(getComputedStyle(element).overflowWrap, look.id).toBe("anywhere")
        }
        stop()
      }
    } finally {
      style.remove()
    }
  })

  const rules = [
    ["shared", sharedCss, "f-help"],
    ["shared", sharedCss, "fact-help"],
    ["reading", readingCss, "fact-help"],
    ["classic", classicCss, "cl-type-help"],
  ] as const

  test("long translations wrap, and Persian mirrors by itself: no fixed width, no one-line text, no left or right", () => {
    for (const [file, css, className] of rules) {
      const body = declarations(css, className)
      expect(body, `${file} .${className}`).not.toBe("")
      expect(body, `${file} .${className}`).not.toMatch(/nowrap|ellipsis|overflow\s*:\s*hidden|(^|[;\s])(width|height)\s*:/)
      expect(body, `${file} .${className}`).not.toMatch(/left|right|text-align/)
    }
  })

  test("the looks' own small-text grey, light and dark; Classic's quiet grey, always light, passes the contrast check", () => {
    expect(declarations(sharedCss, "f-help")).toMatch(/color:\s*var\(--text2\)/)
    expect(declarations(sharedCss, "fact-help")).toMatch(/color:\s*var\(--text2\)/)
    expect(declarations(readingCss, "fact-help")).not.toMatch(/color/)
    expect(declarations(classicCss, "cl-type-help")).toMatch(/color:\s*var\(--quiet\)/)
    for (const [id, css] of [
      ["full-cards", fullCardsCss],
      ["join-panel", joinPanelCss],
      ["reading", readingCss],
    ]) {
      for (const mode of ["", '[data-mode="dark"]']) {
        const selector = `#oiaa-look[data-look="${id}"]${mode}`
        const grey = colourIn(css, selector, "--text2")
        for (const ground of ["--page", "--surface"]) {
          expect(contrast(grey, colourIn(css, selector, ground)), `${selector} ${ground}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
    const classicArea = '#oiaa-look.oiaa[data-look="classic"]'
    expect(contrast(colourIn(classicCss, classicArea, "--quiet"), colourIn(classicCss, classicArea, "--white"))).toBeGreaterThanOrEqual(4.5)
  })
})
