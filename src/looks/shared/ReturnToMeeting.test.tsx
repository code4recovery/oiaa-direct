import { readFileSync } from "node:fs"

import { act } from "react"
import { createRoot } from "react-dom/client"
import {
  createMemoryRouter,
  RouterProvider,
  useParams,
} from "react-router"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import { PageScroll } from "@/components/PageScroll"
import i18n from "@/i18n"
import { classic } from "@/looks/classic"
import { fullCards } from "@/looks/full-cards"
import { joinPanel } from "@/looks/join-panel"
import {
  LooksProvider,
  PageArea,
} from "@/looks/page-area"
import { reading } from "@/looks/reading"
import type { Meeting } from "@/meetingTypes"
import { KEEP_MS } from "@/utils/recent-joins"

import { ListPage } from "./ListPage"
import { LookArea } from "./LookArea"
import type {
  LookDefinition,
  MeetingsListResult,
} from "./types"

// The filters' chips come from the meeting service; these tests are about the box above them
vi.mock("@/hooks/useFacets", () => {
  const none = { types: {}, formats: {}, features: {}, communities: {}, languages: {} }
  return { useFacets: () => ({ scheduledFacets: none, unscheduledFacets: none, error: false, retry: () => undefined }) }
})

// Every card of the list, in every look, asks for its meeting's times once each time it is drawn: here they are
// counted, to see which cards a change of the box draws again
const drawn = vi.hoisted(() => [] as string[])
vi.mock("@/looks/shared/useMeetingTimes", async (original) => {
  const real = await original<typeof import("@/looks/shared/useMeetingTimes")>()
  return {
    ...real,
    useMeetingTimes: (one: Meeting) => {
      drawn.push(one.slug)
      return real.useMeetingTimes(one)
    },
  }
})

// Only the light-and-dark part of the plugin's provider (next-themes), as in looks.test.tsx
vi.mock("@/components/ui/provider", async () => {
  const { ColorModeProvider } = await import("@/components/ui/color-mode")
  return { Provider: ColorModeProvider }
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

const KEY = "oiaa-meetings-joined"
const MINUTE = 60 * 1000
const LOOKS: LookDefinition[] = [classic, fullCards, joinPanel, reading]

const meeting = (fields: Partial<Meeting>): Meeting =>
  ({
    slug: "m",
    name: "M",
    rtc: "",
    type: undefined,
    formats: [],
    features: [],
    communities: [],
    languages: [],
    ...fields,
  }) as Meeting

const ZOOM = "https://us02web.zoom.us/j/670382735?pwd=abc"
const ZOOM_TEL = "tel:+13017158592,,670382735%23"
const ZOO_SITE = "https://zoo.example.org"
const checkup = meeting({
  slug: "checkup",
  name: "A Checkup From the Neck Up",
  timeUTC: "2026-12-10T03:15:00.000Z",
  timezone: "America/New_York",
  type: "O",
  conference_url: ZOOM,
  conference_url_notes: "Meeting ID: 670382735",
  conference_phone: "+1 301 715 8592,,670382735#",
  groupEmail: "zoo@example.org",
  groupWebsite: ZOO_SITE,
})
const PHONE_TEL = "tel:+16465588656,,248631103%23"
const byPhone = meeting({ slug: "by-phone", name: "Phone Only Group", conference_phone: "+16465588656,,248631103#" })
const SITE = "https://site.example.org"
const bySite = meeting({ slug: "by-site", name: "Website Group", groupWebsite: SITE, groupEmail: "site@example.org" })
const byEmail = meeting({ slug: "by-email", name: "Email Group", groupEmail: "mail@example.org" })
const ID_SITE = "https://id.example.org"
const byId = meeting({ slug: "by-id", name: "ID Only Group", conference_url_notes: "Meeting ID: 123 456 7890", groupWebsite: ID_SITE })
const MEET = "https://meet.google.com/abc-defg-hij"
const nightOwls = meeting({ slug: "night-owls", name: "Night Owls Chat", conference_url: MEET })
const MEETINGS = [checkup, byPhone, bySite, byEmail, byId, nightOwls]

const isClassic = (look: LookDefinition) => look === classic
/** The words of the Join button the visitor pressed, in the look's words */
const words = (look: LookDefinition, way: "zoom" | "meet" | "phone" | "website") =>
  isClassic(look)
    ? { zoom: "Zoom", meet: "Google Meet", phone: "Phone", website: "Website" }[way]
    : { zoom: "Join Zoom", meet: "Join Google Meet", phone: "Join by Phone", website: "Visit Website" }[way]
/** "Joined at 7:42 PM"; Classic writes its times with small letters */
const joinedAt = (look: LookDefinition, time: string) => `Joined at ${isClassic(look) ? time.toLowerCase() : time}`

let container: HTMLDivElement | undefined
let root: ReturnType<typeof createRoot> | undefined
let router: ReturnType<typeof createMemoryRouter> | undefined
// The links the browser would have opened (jsdom cannot open them)
let opened: string[] = []
const follow = (event: MouseEvent) => {
  const target = event.target instanceof Element ? event.target.closest("a") : null
  const href = target?.getAttribute("href") ?? ""
  if (!/^(https?|tel|mailto):/.test(href)) return
  if (!event.defaultPrevented) opened.push(href)
  event.preventDefault()
}

/** jsdom has no matchMedia: a phone matches "(max-width: 767px)", a computer does not */
const screen = (phone: boolean) => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: phone && query.includes("max-width"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }))
}

/** A meeting's page in the look; a meeting the service no longer has is "Meeting not found" */
function MeetingRoute({ look }: { look: LookDefinition }) {
  const { slug } = useParams()
  const found = MEETINGS.find((one) => one.slug === slug)
  if (!found) return <p className="gone">Meeting not found</p>
  return <look.MeetingPage meeting={found} group={{ groupInfo: { _id: "g", name: "The Group" }, groupMeetings: [found] }} />
}

const settle = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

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

interface StartOptions {
  phone?: boolean
  meetings?: Meeting[]
  failed?: boolean
  dark?: boolean
  restoreScroll?: boolean
}

/** The list page of a look, and the meetings' pages */
const start = async (look: LookDefinition, options: StartOptions = {}) => {
  const { phone = false, meetings = MEETINGS, failed = false, dark = false, restoreScroll = false } = options
  stop()
  screen(phone)
  const list = Promise.resolve<MeetingsListResult>({ meetings: failed ? [] : meetings, loadFailed: failed })
  const routes = [
    {
      path: "/",
      element: (
        <LookArea look={look}>
          <ListPage look={look} list={list} />
        </LookArea>
      ),
    },
    {
      path: "/group-info/:slug",
      element: (
        <LookArea look={look}>
          <MeetingRoute look={look} />
        </LookArea>
      ),
    },
  ]
  router = createMemoryRouter(restoreScroll ? [{ element: <PageScroll />, children: routes }] : routes)
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
  const page = router
  await act(async () => {
    const content = <RouterProvider router={page} />
    root?.render(dark ? <LooksProvider look={look.id} defaultTheme="dark">{content}</LooksProvider> : content)
    await Promise.resolve()
  })
  await settle()
}

const go = async (to: string | number) => {
  await act(async () => {
    await router?.navigate(to as string)
  })
  await settle()
}

const area = () => {
  if (!container) throw new Error("Nothing drawn")
  return container
}
/** "Return to a meeting", or null */
const box = () => area().querySelector<HTMLElement>(".rtm-area > section")
const mustBox = () => {
  const found = box()
  if (!found) throw new Error("No box")
  return found
}
/** Its name, as a screen reader hears the region */
const regionName = () => {
  const found = mustBox()
  return document.getElementById(found.getAttribute("aria-labelledby") ?? "")?.textContent
}
// A time as the browser writes it may hold a narrow space before "PM"
const plain = (value: string | null | undefined) => value?.replace(/\s/g, " ")
/** Each row: the name, its page, "Joined at …", the button's words and link */
const rows = () =>
  [...(box()?.querySelectorAll("li") ?? [])].map((row) => {
    const [name, button] = [...row.querySelectorAll("a")]
    return [
      name.textContent,
      name.getAttribute("href"),
      plain(row.querySelector(".rtm-time, .cl-rtm-time")?.textContent),
      button.textContent,
      button.getAttribute("href"),
    ]
  })
const names = () => rows().map(([name]) => name)
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "[]") as Record<string, unknown>[]
const status = () => area().querySelector('.rtm-area [role="status"]')
const searchBox = () => area().querySelector('input[type="search"]')

/** A meeting's card on the list */
const card = (name: string) => [...area().querySelectorAll("article")].find((one) => one.querySelector(".m-name")?.textContent === name)
/** A link in a part of the page, by its address */
const link = (scope: ParentNode | undefined, href: string) => {
  const found = scope?.querySelector(`a[href="${href}"]`)
  if (!(found instanceof HTMLElement)) throw new Error(`No link to ${href}`)
  return found
}
const press = async (element: Element | null | undefined) => {
  if (!(element instanceof HTMLElement)) throw new Error("Nothing to press")
  await act(async () => {
    element.click()
    await Promise.resolve()
  })
}
const clearButton = () => [...mustBox().querySelectorAll("button")].find((button) => button.textContent === "Clear this list")
const later = (minutes: number) => {
  vi.setSystemTime(Date.now() + minutes * MINUTE)
}

const scrollYDescriptor = Object.getOwnPropertyDescriptor(window, "scrollY")

beforeEach(() => {
  vi.stubGlobal("Request", TestRequest)
  vi.stubGlobal("scrollTo", () => undefined)
  // Pressed at 7:42 PM, the visitor's time
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 11, 14, 19, 42))
  opened = []
  document.addEventListener("click", follow)
})

afterEach(async () => {
  stop()
  document.removeEventListener("click", follow)
  document.documentElement.className = ""
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  if (scrollYDescriptor) Object.defineProperty(window, "scrollY", scrollYDescriptor)
  localStorage.clear()
  sessionStorage.clear()
  await i18n.changeLanguage("en")
})

describe("Return to a meeting: what a visitor sees", () => {
  test.each(LOOKS.flatMap((look) => [false, true].map((phone) => [look.id, phone, look] as const)))(
    "%s (phone %s): never pressed Join here, so no box and nothing stored",
    async (_, phone, look) => {
      await start(look, { phone })
      expect(card(checkup.name)).toBeDefined()
      expect(box()).toBeNull()
      expect(area().querySelector(".rtm, .cl-rtm, section")).toBeNull()
      expect(localStorage.length).toBe(0)
    }
  )

  test.each(LOOKS.flatMap((look) => [false, true].map((phone) => [look.id, phone, look] as const)))(
    "%s (phone %s): Join on a list card opens the meeting, then the box comes first on the page with one press back",
    async (_, phone, look) => {
      await start(look, { phone })
      await press(link(card(checkup.name), ZOOM))
      expect(opened).toEqual([ZOOM])

      // A region named by its heading, first on the page: before the search and the filters
      expect(mustBox().tagName).toBe("SECTION")
      expect(regionName()).toBe("Return to a meeting")
      const firstControl = area().querySelector("a[href], button, input, select")
      expect(mustBox().contains(firstControl)).toBe(true)
      expect(mustBox().compareDocumentPosition(searchBox() as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(mustBox().compareDocumentPosition(card(checkup.name) as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

      // The name (a link to its page), the time of the press, and the button pressed, in the look's words
      expect(rows()).toEqual([[checkup.name, "/group-info/checkup", joinedAt(look, "7:42 PM"), words(look, "zoom"), ZOOM]])
      const button = mustBox().querySelectorAll("li a")[1]
      expect(button.getAttribute("target")).toBe("_blank")
      expect(button.getAttribute("rel")).toBe("noopener noreferrer")
      expect(button.className).toBe(isClassic(look) ? "cl-btn cl-btn--blue" : "btn btn-primary")
      expect(mustBox().textContent).toContain("Saved only in this browser, for 3 hours.")
      expect(clearButton()?.getAttribute("type")).toBe("button")

      // One press returns them to the meeting
      opened = []
      await press(button)
      expect(opened).toEqual([ZOOM])
    }
  )

  test("Classic draws its own white cards, with its blue buttons and its words", async () => {
    await start(classic)
    await press(link(card(checkup.name), ZOOM))
    // The box itself is no card: each meeting is one
    expect(mustBox().className).toBe("cl-rtm")
    expect([...mustBox().querySelectorAll("li")].map((row) => row.className)).toEqual(["cl-card cl-rtm-row"])
    expect(mustBox().querySelector(".rtm")).toBeNull()
    await start(fullCards)
    expect(mustBox().className).toBe("rtm")
    expect([...mustBox().querySelectorAll("li")].map((row) => row.className)).toEqual(["rtm-row"])
  })

  test("a card per meeting holds its name, the time and its Join button; the heading and the note are outside the cards", async () => {
    for (const look of LOOKS) {
      await start(look)
      await press(link(card(checkup.name), ZOOM))
      later(1)
      await press(link(card(byPhone.name), PHONE_TEL))
      const [heading, list, foot, ...more] = [...mustBox().children]
      expect(more, look.id).toEqual([])
      expect(heading.tagName, look.id).toBe("H2")
      expect(heading.textContent, look.id).toBe("Return to a meeting")
      expect(list.tagName, look.id).toBe("UL")
      expect([...list.children].map((row) => row.tagName), look.id).toEqual(["LI", "LI"])
      // The note and "Clear this list" are about the whole list: after the cards, in none of them
      expect(foot.textContent, look.id).toBe("Saved only in this browser, for 3 hours.Clear this list")
      expect(list.contains(clearButton() ?? null), look.id).toBe(false)
      for (const row of list.children) {
        // In a card: the name and the time, then the button, which comes last (it is drawn under them)
        const [what, button, ...rest] = [...row.children]
        expect(rest, look.id).toEqual([])
        expect([...what.children].map((part) => part.tagName), look.id).toEqual(["A", "SPAN"])
        expect(button.tagName, look.id).toBe("A")
        expect(button.className, look.id).toBe(isClassic(look) ? "cl-btn cl-btn--blue" : "btn btn-primary")
      }
      stop()
      localStorage.clear()
      vi.setSystemTime(new Date(2026, 11, 14, 19, 42))
    }
  })

  test("the time of each press, newest first; no schedule is shown, also for an ongoing meeting", async () => {
    for (const look of LOOKS) {
      await start(look)
      await press(link(card(checkup.name), ZOOM))
      later(5)
      await press(link(card(nightOwls.name), MEET))
      expect(rows(), look.id).toEqual([
        [nightOwls.name, "/group-info/night-owls", joinedAt(look, "7:47 PM"), words(look, "meet"), MEET],
        [checkup.name, "/group-info/checkup", joinedAt(look, "7:42 PM"), words(look, "zoom"), ZOOM],
      ])
      // Neither the meeting's day and time nor "Ongoing"
      expect(mustBox().textContent, look.id).not.toMatch(/Wednesday|Ongoing/)
      stop()
      localStorage.clear()
      vi.setSystemTime(new Date(2026, 11, 14, 19, 42))
    }
  })

  test("opening a meeting and returning without pressing Join stores nothing", async () => {
    for (const look of LOOKS) {
      await start(look)
      await press(link(card(checkup.name), "/group-info/checkup"))
      await settle()
      expect(area().querySelector("h1")?.textContent, look.id).toBe(checkup.name)
      await go(-1)
      expect(box(), look.id).toBeNull()
      expect(localStorage.getItem(KEY), look.id).toBeNull()
    }
  })

  test("Meeting pages do not show the box; a Join press there counts", async () => {
    for (const look of LOOKS) {
      await start(look)
      await go("/group-info/by-phone")
      expect(area().querySelector("h1")?.textContent, look.id).toBe(byPhone.name)
      await press(link(area(), PHONE_TEL))
      expect(box(), look.id).toBeNull()
      expect(area().querySelector(".rtm-area"), look.id).toBeNull()
      await go("/")
      expect(rows(), look.id).toEqual([[byPhone.name, "/group-info/by-phone", joinedAt(look, "7:42 PM"), words(look, "phone"), PHONE_TEL]])
      stop()
      localStorage.clear()
    }
  })
})

describe("Return to a meeting: what counts as a Join press", () => {
  test("video, Join by Phone and the website where a meeting has no link count; nothing else", async () => {
    for (const look of LOOKS) {
      opened = []
      await start(look)
      // Not Join presses: the email standing in for a link, the group's website beside a link or beside an ID to type
      await press(link(card(byEmail.name), "mailto:mail@example.org"))
      await press(link(card(checkup.name), ZOO_SITE))
      await press(link(card(byId.name), ID_SITE))
      expect(opened, look.id).toEqual(["mailto:mail@example.org", ZOO_SITE, ID_SITE])
      expect(box(), look.id).toBeNull()
      expect(localStorage.length, look.id).toBe(0)

      await press(link(card(byPhone.name), PHONE_TEL))
      later(1)
      await press(link(card(bySite.name), SITE))
      expect(rows().map(([name, , , button, href]) => [name, button, href]), look.id).toEqual([
        [bySite.name, words(look, "website"), SITE],
        [byPhone.name, words(look, "phone"), PHONE_TEL],
      ])
      // A phone row dials, in this tab, and says what it calls
      const dial = mustBox().querySelectorAll("li")[1].querySelectorAll("a")[1]
      expect(dial.hasAttribute("target"), look.id).toBe(false)
      expect(dial.getAttribute("title"), look.id).toBe("Call +16465588656,,248631103#")
      stop()
      localStorage.clear()
    }
  })

  test("the phone of a meeting with a video link counts as a phone press", async () => {
    for (const look of LOOKS) {
      await start(look)
      await press(link(card(checkup.name), ZOOM_TEL))
      expect(rows().map(([name, , , button, href]) => [name, button, href]), look.id).toEqual([
        [checkup.name, words(look, "phone"), ZOOM_TEL],
      ])
      stop()
      localStorage.clear()
    }
  })

  test("Classic: the phone number beside its Phone button dials too, and counts", async () => {
    await start(classic)
    await press(card(byPhone.name)?.querySelector(`.cl-jn a[href="${PHONE_TEL}"]`))
    expect(names()).toEqual([byPhone.name])
  })

  test("the middle button (a new tab) counts; the right button does not", async () => {
    for (const look of LOOKS) {
      await start(look)
      const join = link(card(checkup.name), ZOOM)
      await act(async () => {
        join.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 2 }))
        await Promise.resolve()
      })
      expect(box(), look.id).toBeNull()
      await act(async () => {
        join.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 1 }))
        await Promise.resolve()
      })
      expect(names(), look.id).toEqual([checkup.name])
      stop()
      localStorage.clear()
    }
  })

  test("three meetings at most, newest first; the same meeting again is one row, moved to the top", async () => {
    for (const look of LOOKS) {
      await start(look)
      for (const [one, href] of [
        [checkup, ZOOM],
        [byPhone, PHONE_TEL],
        [bySite, SITE],
        [nightOwls, MEET],
      ] as const) {
        await press(link(card(one.name), href))
        later(1)
      }
      expect(names(), look.id).toEqual([nightOwls.name, bySite.name, byPhone.name])

      // Again from the card
      await press(link(card(byPhone.name), PHONE_TEL))
      expect(names(), look.id).toEqual([byPhone.name, nightOwls.name, bySite.name])
      later(1)
      // Again from the box itself: to the top, with the new time
      await press(link(mustBox().querySelectorAll("li")[2], SITE))
      expect(rows().map(([name, , time]) => [name, time]), look.id).toEqual([
        [bySite.name, joinedAt(look, "7:47 PM")],
        [byPhone.name, joinedAt(look, "7:46 PM")],
        [nightOwls.name, joinedAt(look, "7:45 PM")],
      ])
      expect(stored(), look.id).toHaveLength(3)
      stop()
      localStorage.clear()
      vi.setSystemTime(new Date(2026, 11, 14, 19, 42))
    }
  })

  test("what is kept: the name, the page, the link pressed and the time; nothing else", async () => {
    await start(fullCards)
    await press(link(card(checkup.name), ZOOM))
    expect(stored()).toEqual([
      { slug: "checkup", name: checkup.name, way: "video", href: ZOOM, at: new Date(2026, 11, 14, 19, 42).getTime() },
    ])
    expect(Object.keys(localStorage)).toEqual([KEY])
  })
})

describe("Return to a meeting: Clear this list", () => {
  test("a failed Clear keeps the button available to retry and never announces success", async () => {
    await start(reading)
    await press(link(card(checkup.name), ZOOM))
    vi.spyOn(Storage.prototype, "removeItem").mockImplementationOnce(() => {
      throw new DOMException("Unavailable", "SecurityError")
    })
    clearButton()?.focus()
    await press(clearButton())
    expect(status()?.textContent).toBe("")
    expect(names()).toEqual([checkup.name])
    expect(document.activeElement).toBe(clearButton())
    await press(clearButton())
    expect(status()?.textContent).toBe("List cleared.")
    expect(stored()).toEqual([])
  })

  test("Clear while the browser has started blocking storage: the box goes, and nothing is announced as cleared", async () => {
    await start(reading)
    await press(link(card(checkup.name), ZOOM))
    const blocked = () => {
      throw new DOMException("Unavailable", "SecurityError")
    }
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked)
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked)
    await press(clearButton())
    expect(box()).toBeNull()
    expect(status()?.textContent).toBe("")
  })

  test("a later automatic removal does not repeat an earlier Clear announcement", async () => {
    await start(reading)
    await press(link(card(checkup.name), ZOOM))
    await press(clearButton())
    await press(link(card(checkup.name), ZOOM))
    act(() => {
      localStorage.removeItem(KEY)
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
    })
    expect(box()).toBeNull()
    expect(status()?.textContent).toBe("")
  })

  test.each(LOOKS.flatMap((look) => [false, true].map((phone) => [look.id, phone, look] as const)))(
    "%s (phone %s): the box goes, nothing stays, focus moves to the search box, a screen reader hears it",
    async (_, phone, look) => {
      await start(look, { phone })
      await press(link(card(checkup.name), ZOOM))
      later(1)
      await press(link(card(byPhone.name), PHONE_TEL))
      // The announcement's place is there before it is needed
      const said = status()
      expect(said?.textContent).toBe("")
      const clear = clearButton()
      clear?.focus()
      await press(clear)
      expect(box()).toBeNull()
      expect(localStorage.length).toBe(0)
      expect(document.activeElement).toBe(searchBox())
      expect(status()).toBe(said)
      expect(said?.textContent).toBe("List cleared.")
      // The next press brings the box back, and the announcement goes
      await press(link(card(checkup.name), ZOOM))
      expect(names()).toEqual([checkup.name])
      expect(said?.textContent).toBe("")
    }
  )
})

describe("Return to a meeting: keyboard and screen reader", () => {
  test("Tab reaches each name, its Join button and Clear this list before the search box; each Join names its meeting", async () => {
    for (const look of LOOKS) {
      await start(look)
      await press(link(card(checkup.name), ZOOM))
      later(1)
      await press(link(card(byPhone.name), PHONE_TEL))
      expect(mustBox().querySelector("ul")?.getAttribute("role"), look.id).toBe("list")
      const controls = [...area().querySelectorAll<HTMLElement>("a[href], button, input, select")]
      const inBox = [...mustBox().querySelectorAll<HTMLElement>("a[href], button")]
      expect(controls.slice(0, inBox.length), look.id).toEqual(inBox)
      for (const control of inBox) {
        expect(control.tabIndex).toBe(0)
        control.focus()
        expect(document.activeElement).toBe(control)
      }
      // Then the page in its own order: Reading's bar of filters, or the list and then the filters on its right
      const next = look === reading ? searchBox() : area().querySelector("article .m-name a")
      expect(controls[inBox.length], look.id).toBe(next)
      expect(inBox.map((control) => control.textContent), look.id).toEqual([
        byPhone.name,
        words(look, "phone"),
        checkup.name,
        words(look, "zoom"),
        "Clear this list",
      ])
      for (const row of mustBox().querySelectorAll("li")) {
        const [name, join] = [...row.querySelectorAll("a")]
        expect(document.getElementById(join.getAttribute("aria-describedby") ?? ""), look.id).toBe(name)
      }
      stop()
      localStorage.clear()
    }
  })
})

describe("Return to a meeting: hard cases", () => {
  const entry = (fields: Record<string, unknown>) => ({
    slug: "checkup",
    name: checkup.name,
    way: "video",
    href: ZOOM,
    at: Date.now(),
    ...fields,
  })

  test("Persian on a phone in dark mode keeps the name isolated and Classic light", async () => {
    await i18n.changeLanguage("fa")
    localStorage.setItem(KEY, JSON.stringify([entry({ way: "phone", href: PHONE_TEL })]))
    for (const look of LOOKS) {
      await start(look, { dark: true, phone: true })
      expect(mustBox().closest("[dir]")?.getAttribute("dir"), look.id).toBe("rtl")
      expect(mustBox().closest("[data-mode]")?.getAttribute("data-mode"), look.id).toBe(isClassic(look) ? "light" : "dark")
      expect(regionName(), look.id).toBe("بازگشت به جلسه")
      expect(mustBox().querySelector("a bdi")?.textContent, look.id).toBe(checkup.name)
      expect(rows()[0][2], look.id).toMatch(/ساعت .*۷:۴۲.*پیوستید/)
      expect(rows()[0][3], look.id).toBe(isClassic(look) ? "تلفن" : "پیوستن با تلفن")
      expect(link(mustBox(), PHONE_TEL).title, look.id).toContain("\u2066+16465588656,,248631103#\u2069")
      stop()
    }
  })

  test("a meeting removed or renamed since: Join opens the same room, the name leads to its old page", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify([
        entry({ slug: "gone", name: "A Meeting Since Removed", href: "https://zoom.us/j/111" }),
        entry({ name: "The Old Name", at: Date.now() - MINUTE }),
      ])
    )
    const renamed = { ...checkup, name: "The New Name", conference_url: "https://zoom.us/j/222" }
    for (const look of LOOKS) {
      await start(look, { meetings: [renamed] })
      expect(rows(), look.id).toEqual([
        ["A Meeting Since Removed", "/group-info/gone", joinedAt(look, "7:42 PM"), words(look, "zoom"), "https://zoom.us/j/111"],
        ["The Old Name", "/group-info/checkup", joinedAt(look, "7:41 PM"), words(look, "zoom"), ZOOM],
      ])
      // The service no longer has the meeting: its page says so
      await act(async () => {
        mustBox().querySelector<HTMLElement>('a[href="/group-info/gone"]')?.click()
        await Promise.resolve()
      })
      await settle()
      expect(area().querySelector(".gone")?.textContent, look.id).toBe("Meeting not found")
      stop()
    }
  })

  test("the meetings could not be loaded: the box is still there", async () => {
    localStorage.setItem(KEY, JSON.stringify([entry({})]))
    for (const look of LOOKS) {
      await start(look, { failed: true })
      expect(names(), look.id).toEqual([checkup.name])
      stop()
    }
  })

  test("several tabs: one list; a press or Clear in another tab shows here; a tab out of sight catches up when looked at", async () => {
    const otherTab = async (value: unknown[] | null, tell = true) => {
      await act(async () => {
        if (value) localStorage.setItem(KEY, JSON.stringify(value))
        else localStorage.removeItem(KEY)
        if (tell) window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
        await Promise.resolve()
      })
    }
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible")
    for (const look of LOOKS) {
      await start(look)
      await otherTab([entry({})])
      expect(names(), look.id).toEqual([checkup.name])
      await otherTab(null)
      expect(box(), look.id).toBeNull()
      // No word reached this tab; it looks again when it is shown
      await otherTab([entry({ slug: "by-phone", name: byPhone.name, way: "phone", href: PHONE_TEL })], false)
      expect(box(), look.id).toBeNull()
      await act(async () => {
        document.dispatchEvent(new Event("visibilitychange"))
        await Promise.resolve()
      })
      expect(names(), look.id).toEqual([byPhone.name])
      stop()
      localStorage.clear()
    }
  })

  test("a press followed immediately by Clear in a different tab cannot leave a stale row", async () => {
    await start(fullCards)
    act(() => {
      localStorage.setItem(KEY, JSON.stringify([entry({})]))
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
      localStorage.removeItem(KEY)
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
    })
    expect(box()).toBeNull()
  })

  test("a row goes three hours after its press, also while the page stays open", async () => {
    const timers = vi.spyOn(globalThis, "setTimeout")
    localStorage.setItem(
      KEY,
      JSON.stringify([
        entry({ at: Date.now() - KEEP_MS + MINUTE }),
        entry({ slug: "by-site", name: bySite.name, way: "website", href: SITE, at: Date.now() - KEEP_MS - MINUTE }),
      ])
    )
    await start(fullCards)
    expect(names()).toEqual([checkup.name])
    link(mustBox(), ZOOM).focus()
    const call = timers.mock.calls.find(([, delay]) => (delay ?? 0) > 10 * 1000)
    expect(call?.[1]).toBe(MINUTE)
    later(1)
    await act(async () => {
      ;(call?.[0] as () => void)()
      await Promise.resolve()
    })
    expect(box()).toBeNull()
    expect(document.activeElement).toBe(searchBox())
  })

  test("older presses are erased the next time the directory opens in this browser, on any of its pages", async () => {
    screen(false)
    const fresh = entry({})
    localStorage.setItem(KEY, JSON.stringify([fresh, entry({ slug: "old", at: Date.now() - KEEP_MS - MINUTE })]))
    container = document.createElement("div")
    document.body.append(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(
        <LooksProvider look="reading">
          <PageArea>{() => <p>A meeting&apos;s page</p>}</PageArea>
        </LooksProvider>
      )
      await Promise.resolve()
    })
    expect(stored()).toEqual([fresh])
    // Restoring the page from the back-forward cache skips the initial React mount.
    later(180)
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  test("a press after storage is blocked still opens the meeting and hides any previous rows", async () => {
    await start(fullCards)
    await press(link(card(checkup.name), ZOOM))
    expect(names()).toEqual([checkup.name])
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Unavailable", "SecurityError")
    })
    await press(link(card(byPhone.name), PHONE_TEL))
    expect(opened).toEqual([ZOOM, PHONE_TEL])
    expect(box()).toBeNull()
  })

  test("a browser that blocks storage: the meeting opens, no box, no error", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError")
    })
    const errors = vi.spyOn(console, "error")
    for (const look of LOOKS) {
      await start(look)
      await press(link(card(checkup.name), ZOOM))
      await press(link(card(byPhone.name), PHONE_TEL))
      expect(opened, look.id).toEqual([ZOOM, PHONE_TEL])
      expect(box(), look.id).toBeNull()
      stop()
      opened = []
    }
    expect(errors).not.toHaveBeenCalled()
  })

  test("a language switch: the box's words follow the page; the list is the same", async () => {
    for (const look of LOOKS) {
      await start(look)
      await press(link(card(checkup.name), ZOOM))
      await act(async () => {
        await i18n.changeLanguage("es")
      })
      expect(regionName(), look.id).toBe("Volver a una reunión")
      expect(mustBox().textContent, look.id).toContain("Guardado solo en este navegador, durante 3 horas.")
      expect(rows()[0][2], look.id).toMatch(/^Se unió: 7:42/)
      expect(rows()[0][3], look.id).toBe(isClassic(look) ? "Zoom" : "Unirse a Zoom")
      expect(clearButton(), look.id).toBeUndefined()
      expect([...mustBox().querySelectorAll("button")].map((button) => button.textContent), look.id).toEqual(["Borrar esta lista"])
      expect(stored(), look.id).toHaveLength(1)
      await act(async () => {
        await i18n.changeLanguage("en")
      })
      stop()
      localStorage.clear()
    }
  })
})

describe("Return to a meeting: the box does not move the list under the reader", () => {
  const ROW = 100
  // A row's height; a narrower window wraps its lines
  let row = ROW
  let y = 0
  let frames: FrameRequestCallback[] = []
  let scrollBy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    row = ROW
    y = 0
    frames = []
    // jsdom lays nothing out (every box is 0 by 0 at 0): the box's area is 100px a row, at the top of the page
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const isArea = this.classList.contains("rtm-area")
      const top = isArea ? -y : 0
      const height = isArea ? this.querySelectorAll("li").length * row : 0
      return { x: 0, y: top, top, left: 0, right: 0, width: 0, height, bottom: top + height, toJSON: () => ({}) }
    })
    scrollBy = vi.fn(({ top }: ScrollToOptions) => {
      y += top ?? 0
    })
    vi.stubGlobal("scrollBy", scrollBy)
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback))
    vi.stubGlobal("cancelAnimationFrame", () => undefined)
    Object.defineProperty(window, "scrollY", { configurable: true, get: () => y })
  })

  test("a press on a card, or in another tab, moves the page with the box; the same meeting again, nothing", async () => {
    for (const look of LOOKS) {
      await start(look)
      y = 0
      await press(link(card(checkup.name), ZOOM))
      expect(scrollBy, look.id).toHaveBeenLastCalledWith({ top: ROW, behavior: "instant" })
      expect(y, look.id).toBe(ROW)
      y = 1500
      await press(link(card(byPhone.name), PHONE_TEL))
      expect(y, look.id).toBe(1500 + ROW)
      scrollBy.mockClear()
      await press(link(card(checkup.name), ZOOM))
      expect(names(), look.id).toEqual([checkup.name, byPhone.name])
      expect(scrollBy, look.id).not.toHaveBeenCalled()
      // Another tab adds a third
      await act(async () => {
        localStorage.setItem(
          KEY,
          JSON.stringify([{ slug: "by-site", name: bySite.name, way: "website", href: SITE, at: Date.now() }, ...stored()])
        )
        window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
        await Promise.resolve()
      })
      expect(scrollBy, look.id).toHaveBeenLastCalledWith({ top: ROW, behavior: "instant" })
      stop()
      localStorage.clear()
      scrollBy.mockClear()
    }
  })

  test("Clear this list is pressed in the box: the page is not scrolled", async () => {
    await start(fullCards)
    await press(link(card(checkup.name), ZOOM))
    scrollBy.mockClear()
    await press(clearButton())
    expect(box()).toBeNull()
    expect(scrollBy).not.toHaveBeenCalled()
  })

  test("PageScroll restores the old position before adding the box height, exactly once", async () => {
    vi.stubGlobal("scrollTo", (_x: number, to: number) => {
      y = to
    })
    await start(joinPanel, { restoreScroll: true })
    y = 2300
    await go("/group-info/checkup")
    expect(y).toBe(0)
    await press(link(area(), ZOOM))
    frames = []
    await go(-1)
    expect(y).toBe(2300)
    // The browser anchors again when the list finishes measuring its notes.
    y += 42
    frames.forEach((frame) => {
      frame(0)
    })
    expect(y).toBe(2300 + ROW)
  })

  test("Back after a Join press on a meeting's page: the list is where the visitor left it", async () => {
    for (const look of LOOKS) {
      await start(look)
      await go("/group-info/checkup")
      await press(link(area(), ZOOM))
      frames = []
      await go(-1)
      expect(names(), look.id).toEqual([checkup.name])
      // The browser puts back the place the visitor left (components/PageScroll.tsx), then the box's height is added
      y = 2400
      frames.forEach((frame) => {
        frame(0)
      })
      expect(scrollBy, look.id).toHaveBeenCalledWith({ top: ROW, behavior: "instant" })
      expect(y, look.id).toBe(2400 + ROW)

      // Left at the very top: the page simply starts with the box
      scrollBy.mockClear()
      await go("/group-info/by-phone")
      await press(link(area(), PHONE_TEL))
      frames = []
      await go(-1)
      y = 0
      frames.forEach((frame) => {
        frame(0)
      })
      expect(scrollBy, look.id).not.toHaveBeenCalled()

      // Nothing changed while away: nothing moves
      await go("/group-info/checkup")
      frames = []
      await go(-1)
      y = 2400
      frames.forEach((frame) => {
        frame(0)
      })
      expect(scrollBy, look.id).not.toHaveBeenCalled()
      stop()
      localStorage.clear()
    }
  })

  test("Back between filter visits adjusts for a box added without remounting the list", async () => {
    await start(fullCards)
    await go("/?search=phone")
    await press(link(card(byPhone.name), PHONE_TEL))
    scrollBy.mockClear()
    frames = []
    await go(-1)
    y = 1200
    frames.forEach((frame) => {
      frame(0)
    })
    expect(y).toBe(1200 + ROW)
  })

  test("Back after the window narrowed on the list: the box was already that tall when the visitor left, so nothing moves", async () => {
    await start(reading)
    await press(link(card(checkup.name), ZOOM))
    expect(scrollBy).toHaveBeenCalledTimes(1)
    scrollBy.mockClear()
    // The window narrows: the box's lines wrap, and the browser keeps the list in view by itself
    row = 130
    await go("/group-info/by-site")
    frames = []
    await go(-1)
    y = 2400
    frames.forEach((frame) => {
      frame(0)
    })
    expect(scrollBy).not.toHaveBeenCalled()
  })
})

/** The cards of the list that are marked, by name, in the list's order */
const marked = () => [...area().querySelectorAll("article.is-joined")].map((one) => one.querySelector(".m-name")?.textContent)
/** "Joined at 7:42 PM" on a meeting's card, if it is marked */
const mark = (name: string) => plain(card(name)?.querySelector(".joined-mark")?.textContent)

describe("Return to a meeting: the meeting's card on the list is marked", () => {
  test.each(LOOKS.flatMap((look) => [false, true].map((phone) => [look.id, phone, look] as const)))(
    "%s (phone %s): a Join press marks that card with the box's words, after its name; no other card",
    async (_, phone, look) => {
      await start(look, { phone })
      expect(marked()).toEqual([])
      expect(area().querySelector(".joined-mark")).toBeNull()
      await press(link(card(checkup.name), ZOOM))
      expect(marked()).toEqual([checkup.name])
      expect(mark(checkup.name)).toBe(joinedAt(look, "7:42 PM"))
      expect(mark(checkup.name)).toBe(rows()[0][2])
      // Read after the name it belongs to
      expect(card(checkup.name)?.querySelector(".m-name")?.nextElementSibling?.className).toBe("joined-mark")
      expect(area().querySelectorAll(".joined-mark")).toHaveLength(1)
      // Pressed again later: one mark, with the new time
      later(4)
      await press(link(card(checkup.name), ZOOM))
      expect(marked()).toEqual([checkup.name])
      expect(mark(checkup.name)).toBe(joinedAt(look, "7:46 PM"))
    }
  )

  test("the Join buttons of a marked card stay as they are: the same words, look and link, and they still join", async () => {
    for (const look of LOOKS) {
      opened = []
      await start(look)
      const controls = () =>
        [...(card(checkup.name)?.querySelectorAll("a[href], button") ?? [])].map((one) => [
          one.textContent,
          one.className,
          one.getAttribute("href"),
        ])
      const before = controls()
      await press(link(card(checkup.name), ZOOM))
      expect(marked(), look.id).toEqual([checkup.name])
      expect(controls(), look.id).toEqual(before)
      await press(link(card(checkup.name), ZOOM))
      await press(link(card(checkup.name), ZOOM_TEL))
      expect(opened, look.id).toEqual([ZOOM, ZOOM, ZOOM_TEL])
      stop()
      localStorage.clear()
    }
  })

  test("the mark stays exactly as long as the meeting's row in the box: a fourth meeting, Clear this list, another tab", async () => {
    for (const look of LOOKS) {
      await start(look)
      for (const [one, href] of [
        [checkup, ZOOM],
        [byPhone, PHONE_TEL],
        [bySite, SITE],
      ] as const) {
        await press(link(card(one.name), href))
        later(1)
      }
      expect(marked(), look.id).toEqual([checkup.name, byPhone.name, bySite.name])
      // A fourth: the oldest leaves the box, and its card is no longer marked
      await press(link(card(nightOwls.name), MEET))
      expect(names(), look.id).toEqual([nightOwls.name, bySite.name, byPhone.name])
      expect(marked(), look.id).toEqual([byPhone.name, bySite.name, nightOwls.name])
      expect(mark(checkup.name), look.id).toBeUndefined()

      await press(clearButton())
      expect(marked(), look.id).toEqual([])
      expect(area().querySelector(".joined-mark"), look.id).toBeNull()

      // A press in another tab of the site
      await act(async () => {
        localStorage.setItem(KEY, JSON.stringify([{ slug: "by-site", name: bySite.name, way: "website", href: SITE, at: Date.now() }]))
        window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
        await Promise.resolve()
      })
      expect(marked(), look.id).toEqual([bySite.name])
      await act(async () => {
        localStorage.removeItem(KEY)
        window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
        await Promise.resolve()
      })
      expect(marked(), look.id).toEqual([])
      stop()
      localStorage.clear()
      vi.setSystemTime(new Date(2026, 11, 14, 19, 42))
    }
  })

  test("three hours after the press the mark goes with the row, also while the page stays open", async () => {
    const timers = vi.spyOn(globalThis, "setTimeout")
    localStorage.setItem(
      KEY,
      JSON.stringify([{ slug: "checkup", name: checkup.name, way: "video", href: ZOOM, at: Date.now() - KEEP_MS + MINUTE }])
    )
    await start(classic)
    expect(marked()).toEqual([checkup.name])
    expect(mark(checkup.name)).toBe("Joined at 4:43 pm")
    const call = timers.mock.calls.find(([, delay]) => (delay ?? 0) > 10 * 1000)
    later(1)
    await act(async () => {
      ;(call?.[0] as () => void)()
      await Promise.resolve()
    })
    expect(box()).toBeNull()
    expect(marked()).toEqual([])
  })

  test("a press on a meeting's page marks its card back on the list; the page itself is never marked", async () => {
    for (const look of LOOKS) {
      await start(look)
      await go("/group-info/checkup")
      await press(link(area(), ZOOM))
      // Neither the meeting's page nor its group's meetings on it
      expect(area().querySelector(".is-joined, .joined-mark"), look.id).toBeNull()
      await go(-1)
      expect(marked(), look.id).toEqual([checkup.name])
      stop()
      localStorage.clear()
    }
  })

  test("a meeting renamed since is still marked, by its page; one that is not on the list shown marks nothing", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify([
        { slug: "gone", name: "A Meeting Since Removed", way: "video", href: "https://zoom.us/j/111", at: Date.now() },
        { slug: "checkup", name: "The Old Name", way: "video", href: ZOOM, at: Date.now() - MINUTE },
      ])
    )
    const renamed = { ...checkup, name: "The New Name" }
    for (const look of LOOKS) {
      await start(look, { meetings: [renamed, byPhone] })
      expect(names(), look.id).toEqual(["A Meeting Since Removed", "The Old Name"])
      expect(marked(), look.id).toEqual(["The New Name"])
      expect(mark("The New Name"), look.id).toBe(joinedAt(look, "7:41 PM"))
      stop()
    }
  })

  test("the mark's words follow the page's language, as the box's do", async () => {
    await start(fullCards)
    await press(link(card(checkup.name), ZOOM))
    await act(async () => {
      await i18n.changeLanguage("es")
    })
    expect(mark(checkup.name)).toMatch(/^Se unió: 7:42/)
    expect(mark(checkup.name)).toBe(rows()[0][2])
  })

  test("a change of the box draws again only the cards whose mark comes or goes, not the whole list", async () => {
    // The list can be 1,000 cards long, and a Join press must not wait for all of them before the meeting opens
    const more = Array.from({ length: 19 }, (_, at) =>
      meeting({ slug: `more-${String(at)}`, name: `One More ${String(at)}`, conference_url: `https://zoom.us/j/${String(at)}` })
    )
    for (const look of LOOKS) {
      await start(look, { meetings: [...MEETINGS, ...more] })
      expect(area().querySelectorAll("article"), look.id).toHaveLength(25)
      expect(new Set(drawn).size, look.id).toBe(25)
      drawn.length = 0
      await press(link(card(checkup.name), ZOOM))
      expect(marked(), look.id).toEqual([checkup.name])
      expect(drawn, look.id).toEqual(["checkup"])

      drawn.length = 0
      later(1)
      await press(link(card(byPhone.name), PHONE_TEL))
      expect(marked(), look.id).toEqual([checkup.name, byPhone.name])
      expect(drawn, look.id).toEqual(["by-phone"])

      // The same meeting again: its mark takes the new time; the other marked card is left alone
      drawn.length = 0
      later(1)
      await press(link(card(checkup.name), ZOOM))
      expect(mark(checkup.name), look.id).toBe(joinedAt(look, "7:44 PM"))
      expect(drawn, look.id).toEqual(["checkup"])

      // Another tab's press, then "Clear this list": the cards whose marks go, each once
      drawn.length = 0
      await act(async () => {
        localStorage.setItem(KEY, JSON.stringify([{ slug: "by-site", name: bySite.name, way: "website", href: SITE, at: Date.now() }, ...stored()]))
        window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
        await Promise.resolve()
      })
      expect(marked(), look.id).toEqual([checkup.name, byPhone.name, bySite.name])
      expect(drawn, look.id).toEqual(["by-site"])
      drawn.length = 0
      await press(clearButton())
      expect(marked(), look.id).toEqual([])
      expect([...drawn].sort(), look.id).toEqual(["by-phone", "by-site", "checkup"])
      stop()
      localStorage.clear()
      drawn.length = 0
      vi.setSystemTime(new Date(2026, 11, 14, 19, 42))
    }
  })

  test("a browser that blocks storage: nothing is marked, no error", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError")
    })
    const errors = vi.spyOn(console, "error")
    await start(joinPanel)
    await press(link(card(checkup.name), ZOOM))
    expect(opened).toEqual([ZOOM])
    expect(marked()).toEqual([])
    expect(errors).not.toHaveBeenCalled()
  })
})

const stylesheet = (path: string) => readFileSync(new URL(path, import.meta.url), "utf-8")
const sharedCss = stylesheet("./looks.css")
const classicCss = stylesheet("../classic/classic.css")
const fullCardsCss = stylesheet("../full-cards/full-cards.css")
const readingCss = stylesheet("../reading/reading.css")

/** The stylesheet's rules for a phone, "@media (max-width: 767px)", and its other rules */
const byScreen = (css: string) => {
  const phone: string[] = []
  const other: string[] = []
  let done = 0
  let from = css.indexOf("@media (max-width: 767px)")
  while (from >= 0) {
    const open = css.indexOf("{", from)
    let depth = 0
    let at = open
    for (; at < css.length; at += 1) {
      if (css[at] === "{") depth += 1
      if (css[at] === "}") depth -= 1
      if (depth === 0) break
    }
    phone.push(css.slice(open + 1, at))
    other.push(css.slice(done, from))
    done = at + 1
    from = css.indexOf("@media (max-width: 767px)", at)
  }
  other.push(css.slice(done))
  return { phone: phone.join("\n"), other: other.join("\n") }
}
const phoneBlocks = (css: string) => byScreen(css).phone
/** The declarations of the rules whose selector ends with this one */
const declarations = (css: string, selector: string) =>
  [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => selectors.split(",").some((one) => one.trim().endsWith(selector)))
    .map(([, , body]) => body.trim())
    .join(" ")

const joinPanelCss = stylesheet("../join-panel/join-panel.css")
/** The declarations of the rules outside the phone blocks whose selector ends with this one */
const wide = (css: string, selector: string) => declarations(byScreen(css).other, selector)

describe("Return to a meeting: how it is drawn", () => {
  test("the name inside bdi can wrap even with the theme reset on a narrow phone", () => {
    for (const [css, selector] of [[sharedCss, ".rtm-name bdi"], [classicCss, ".cl-rtm-name bdi"]]) {
      expect(declarations(css, selector)).toContain("overflow-wrap: anywhere")
    }
  })

  test("up to three cards side by side, each a third of the width whatever their number; one under another on a phone", () => {
    for (const [css, list] of [[sharedCss, ".rtm-rows"], [classicCss, ".cl-rtm-rows"]]) {
      expect(wide(css, list)).toContain("display: grid")
      expect(wide(css, list)).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))")
      expect(declarations(phoneBlocks(css), list)).toContain("grid-template-columns: minmax(0, 1fr)")
    }
  })

  test("the heading and the note stand on the page: the box is no card, each meeting is one", () => {
    // Full cards, Join panel and Reading: the look's own card in its colours for light and dark, no fixed colour
    for (const css of [sharedCss, fullCardsCss, joinPanelCss, readingCss]) {
      expect(declarations(css, ".rtm")).not.toMatch(/background|border|padding/)
    }
    const card = declarations(sharedCss, ".rtm-row")
    expect(card).toContain("background: var(--surface)")
    expect(card).toContain("border: 1px solid var(--border)")
    expect(card).toContain("border-radius: var(--r-card)")
    const all = [sharedCss, fullCardsCss, joinPanelCss, readingCss]
      .flatMap((css) => [...css.matchAll(/([^{}]*\.rtm[^{}]*)\{([^{}]*)\}/g)].map(([, , body]) => body))
      .join(" ")
    expect(all).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i)
    expect(declarations(fullCardsCss, '[data-look="full-cards"] .rtm-row')).toContain("border-top: 3px solid var(--accent)")
    expect(declarations(readingCss, '[data-look="reading"] .rtm-area')).toContain("max-width: 760px")
    // Classic: the box has no card's look of its own (ClassicReturn gives each meeting the old page's cl-card)
    expect(declarations(classicCss, ".cl-rtm")).not.toMatch(/background|border|padding|shadow/)
    expect(declarations(classicCss, ".cl-rtm-foot .cl-clear")).toContain("margin-inline-start: 0")
  })

  test("in a card the Join button is under the name, at the card's start and foot, as on a card of the list", () => {
    for (const [css, row, button] of [
      [sharedCss, ".rtm-row", ".rtm-row .btn"],
      [classicCss, ".cl-card", ".cl-rtm-row .cl-btn"],
    ]) {
      expect(wide(css, row)).toContain("flex-direction: column")
      expect(wide(css, button)).toContain("align-self: flex-start")
      // Side by side, the buttons line up under names of one line and of two
      expect(wide(css, button)).toContain("margin-top: auto")
      expect(wide(css, button)).toContain("max-width: 100%")
    }
    // Join panel: across the card, as on its "How to join" panel
    expect(declarations(joinPanelCss, '[data-look="join-panel"] .rtm-row .btn')).toContain("width: 100%")
    // A card is a third of the width: words too long for it wrap inside the button at every width, also in Classic,
    // whose buttons are otherwise one line and 40px high ("Partecipa alla riunione" on a tablet)
    for (const [css, button] of [
      [sharedCss, ".rtm-row .btn"],
      [classicCss, ".cl-rtm-row .cl-btn"],
    ]) {
      expect(wide(css, button)).toContain("white-space: normal")
      expect(wide(css, button)).toMatch(/padding-block: \d+px/)
    }
    expect(wide(classicCss, ".cl-rtm-row .cl-btn")).toContain("height: auto")
    expect(wide(classicCss, ".cl-rtm-row .cl-btn")).toContain("min-height: 40px")
  })

  test("on a phone: the button across the card where the look's list cards do the same; Classic keeps it at the start", () => {
    expect(declarations(phoneBlocks(sharedCss), ".rtm-row .btn")).toContain("width: 100%")
    const classicButton = declarations(phoneBlocks(classicCss), ".cl-rtm-row .cl-btn")
    expect(classicButton).not.toContain("width: 100%")
    expect(classicButton).toContain("min-height: 44px")
  })

  test("the mark on a card of the list takes no room: the card is as tall as before, so the list does not move", () => {
    const badge = declarations(sharedCss, ".joined-mark")
    expect(badge).toContain("position: absolute")
    expect(badge).toContain("top: 0")
    // One line, however long the language's words
    expect(badge).toContain("white-space: nowrap")
    expect(badge).toContain("max-width: calc(100% - 32px)")
    // The card: a ring and a colour, nothing that changes its size
    for (const [css, selector] of [
      [sharedCss, ".m.is-joined"],
      [readingCss, '[data-look="reading"] .m.is-joined'],
      [classicCss, ".cl-card.is-joined"],
    ]) {
      const ring = declarations(css, selector)
      expect(ring).toContain("box-shadow:")
      expect(ring).not.toMatch(/border(?!-color)|padding|margin|height|width|font|display|gap/)
    }
    expect(declarations(sharedCss, ".m.is-joined")).toContain("position: relative")
    expect(declarations(classicCss, ".cl-card.is-joined")).toContain("position: relative")
    // The look's own colours for light and dark, no fixed colour
    const shared = [sharedCss, fullCardsCss, joinPanelCss, readingCss]
      .flatMap((css) => [...css.matchAll(/([^{}]*(?:is-joined|joined-mark)[^{}]*)\{([^{}]*)\}/g)].map(([, , body]) => body))
      .join(" ")
    expect(shared).toContain("var(--primary)")
    expect(shared).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i)
  })
})
