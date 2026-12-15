import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import {
  clearJoins,
  forgetOldJoins,
  joinPress,
  KEEP_MS,
  onJoinsChange,
  recentJoins,
  rememberJoin,
  telNumber,
} from "./recent-joins"

const KEY = "oiaa-meetings-joined"
const NOW = Date.UTC(2026, 11, 14, 3, 42)
const MINUTE = 60 * 1000

const zoom = { slug: "checkup", name: "A Checkup From the Neck Up" }
const ZOOM_LINK = "https://us02web.zoom.us/j/670382735?pwd=abc"
const TEL = "tel:+13017158592,,670382735%23"

const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "null") as unknown
const store = (value: unknown) => {
  localStorage.setItem(KEY, typeof value === "string" ? value : JSON.stringify(value))
}
const names = () => recentJoins(NOW).map((join) => join.name)

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe("what a Join press keeps", () => {
  test("nothing until a press; then the name, the page, the button pressed, its link and the time, and nothing else", () => {
    expect(recentJoins(NOW)).toEqual([])
    expect(localStorage.length).toBe(0)
    rememberJoin({ ...zoom, rtc: "x", notes: ["private?"] } as typeof zoom, "video", ZOOM_LINK, NOW)
    expect(stored()).toEqual([{ slug: "checkup", name: "A Checkup From the Neck Up", way: "video", href: ZOOM_LINK, at: NOW }])
    expect(localStorage.length).toBe(1)
  })

  test("three meetings at most, newest first; the same meeting again is one row, at the top, with its new button", () => {
    rememberJoin({ slug: "a", name: "A" }, "video", "https://zoom.us/j/1", NOW - 4 * MINUTE)
    rememberJoin({ slug: "b", name: "B" }, "phone", "tel:+1555", NOW - 3 * MINUTE)
    rememberJoin({ slug: "c", name: "C" }, "website", "https://c.example.org", NOW - 2 * MINUTE)
    expect(names()).toEqual(["C", "B", "A"])
    rememberJoin({ slug: "d", name: "D" }, "video", "https://zoom.us/j/4", NOW - MINUTE)
    expect(names()).toEqual(["D", "C", "B"])
    rememberJoin({ slug: "b", name: "B" }, "video", "https://zoom.us/j/2", NOW)
    expect(recentJoins(NOW).map((join) => [join.name, join.way, join.at])).toEqual([
      ["B", "video", NOW],
      ["D", "video", NOW - MINUTE],
      ["C", "website", NOW - 2 * MINUTE],
    ])
    expect(stored()).toHaveLength(3)
  })

  test("a press with no link to keep records nothing", () => {
    rememberJoin(zoom, "video", "", NOW)
    rememberJoin(zoom, "video", "javascript:alert(1)", NOW)
    rememberJoin(zoom, "phone", "tel:call us", NOW)
    rememberJoin(zoom, "website", "mailto:group@example.org", NOW)
    rememberJoin({ slug: "", name: "No page" }, "video", ZOOM_LINK, NOW)
    expect(localStorage.length).toBe(0)
  })

  test("Clear this list leaves nothing stored", () => {
    rememberJoin(zoom, "video", ZOOM_LINK, NOW)
    clearJoins()
    expect(localStorage.length).toBe(0)
    expect(recentJoins(NOW)).toEqual([])
  })
})

describe("three hours", () => {
  test("a press shows for three hours, then no more", () => {
    rememberJoin(zoom, "video", ZOOM_LINK, NOW)
    expect(recentJoins(NOW + KEEP_MS - 1)).toHaveLength(1)
    expect(recentJoins(NOW + KEEP_MS)).toEqual([])
    expect(KEEP_MS).toBe(3 * 60 * MINUTE)
  })

  test("a future timestamp cannot extend the three-hour window", () => {
    rememberJoin(zoom, "video", ZOOM_LINK, NOW)
    expect(recentJoins(NOW - 1)).toEqual([])
    forgetOldJoins(NOW - MINUTE)
    expect(stored()).toBeNull()
  })

  test("the next time the directory opens, older presses are erased; fresh ones stay as they are", () => {
    const fresh = { slug: "a", name: "A", way: "video", href: "https://zoom.us/j/1", at: NOW - KEEP_MS + MINUTE }
    store([fresh, { slug: "b", name: "B", way: "phone", href: "tel:+1555", at: NOW - KEEP_MS - MINUTE }])
    forgetOldJoins(NOW)
    expect(stored()).toEqual([fresh])
    const write = vi.spyOn(Storage.prototype, "setItem")
    const remove = vi.spyOn(Storage.prototype, "removeItem")
    forgetOldJoins(NOW)
    expect(write).not.toHaveBeenCalled()
    forgetOldJoins(NOW + KEEP_MS)
    expect(localStorage.length).toBe(0)
    expect(remove).toHaveBeenCalledTimes(1)
  })

  test("a browser that never pressed Join keeps nothing when the directory opens", () => {
    const write = vi.spyOn(Storage.prototype, "setItem")
    forgetOldJoins(NOW)
    expect(write).not.toHaveBeenCalled()
    expect(localStorage.length).toBe(0)
  })
})

describe("what the browser holds is checked before it is shown", () => {
  const valid = { ...zoom, way: "video", href: ZOOM_LINK, at: NOW }

  test.each([
    { slug: "" },
    { href: " https://zoom.us/j/1" },
    { way: "phone", href: "tel:+1234567890123456" },
    { at: NOW - 0.5 },
  ])("rejects a malformed stored field %o without losing the next meeting", (fields) => {
    const other = { ...valid, slug: "جلسه-۲", href: "https://zoom.us/j/ 123" }
    store([{ ...valid, ...fields }, other])
    forgetOldJoins(NOW)
    expect(stored()).toEqual([other])
  })

  test("a meeting stored twice is one row, with its newest press, and one entry once the directory opens", () => {
    const earlier = { ...valid, way: "phone", href: TEL, at: NOW - MINUTE }
    store([earlier, valid])
    expect(recentJoins(NOW)).toEqual([valid])
    forgetOldJoins(NOW)
    expect(stored()).toEqual([valid])
  })

  test("unexpected fields are never returned or written back, even on the next press", () => {
    const extra = { ...valid, notes: "unrelated", details: { field: 1 } }
    store([extra])
    expect(recentJoins(NOW)).toEqual([valid])
    forgetOldJoins(NOW)
    expect(stored()).toEqual([valid])
    store([extra])
    rememberJoin({ slug: "b", name: "B" }, "phone", "tel:+1555", NOW)
    expect(stored()).toEqual([expect.objectContaining({ slug: "b" }), valid])
  })

  test.each([
    ["not JSON", "{"],
    ["not a list", { slug: "a" }],
    ["a script for a link", [{ slug: "a", name: "A", way: "video", href: "javascript:alert(1)", at: NOW }]],
    ["a web link for a phone", [{ slug: "a", name: "A", way: "phone", href: "https://evil.example", at: NOW }]],
    ["an email for a website", [{ slug: "a", name: "A", way: "website", href: "mailto:a@example.org", at: NOW }]],
    ["an unknown button", [{ slug: "a", name: "A", way: "email", href: "https://a.example", at: NOW }]],
    ["no time", [{ slug: "a", name: "A", way: "video", href: "https://zoom.us/j/1" }]],
    ["no page", [{ name: "A", way: "video", href: "https://zoom.us/j/1", at: NOW }]],
    ["a tel: link with no number", [{ slug: "a", name: "A", way: "phone", href: "tel:%23%23", at: NOW }]],
  ])("%s: nothing shown, and erased when the directory opens", (_, value) => {
    store(value)
    expect(recentJoins(NOW)).toEqual([])
    forgetOldJoins(NOW)
    expect(localStorage.length).toBe(0)
  })

  test("a tel: link as the join block writes it, with pauses and an access code, is kept", () => {
    rememberJoin(zoom, "phone", TEL, NOW)
    expect(recentJoins(NOW).map((join) => join.href)).toEqual([TEL])
    expect(telNumber(TEL)).toBe("+13017158592,,670382735#")
  })
})

describe("a browser that blocks storage", () => {
  test("a failed read cannot overwrite an existing list", () => {
    rememberJoin(zoom, "video", ZOOM_LINK, NOW)
    vi.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => {
      throw new DOMException("Unavailable", "SecurityError")
    })
    rememberJoin({ slug: "b", name: "B" }, "phone", "tel:+1555", NOW)
    expect(names()).toEqual([zoom.name])
  })

  test("a full store cannot prevent erasure of expired data", () => {
    rememberJoin(zoom, "video", ZOOM_LINK, NOW - KEEP_MS + MINUTE)
    rememberJoin({ slug: "b", name: "B" }, "phone", "tel:+1555", NOW)
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError")
    })
    const changed = vi.fn()
    const stop = onJoinsChange(changed)
    forgetOldJoins(NOW + MINUTE)
    stop()
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(changed).toHaveBeenCalledOnce()
  })

  test("no list and no error, whatever is pressed", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError")
    })
    expect(() => {
      rememberJoin(zoom, "video", ZOOM_LINK, NOW)
      forgetOldJoins(NOW)
      clearJoins()
    }).not.toThrow()
    expect(recentJoins(NOW)).toEqual([])
  })

  test("storage that is full: no error, nothing kept", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError")
    })
    expect(() => {
      rememberJoin(zoom, "video", ZOOM_LINK, NOW)
    }).not.toThrow()
    expect(recentJoins(NOW)).toEqual([])
  })
})

describe("telling the page", () => {
  test("a press or Clear on this page, and a change in another tab, call back; other keys do not", () => {
    const listener = vi.fn()
    const stop = onJoinsChange(listener)
    rememberJoin(zoom, "video", ZOOM_LINK, NOW)
    clearJoins()
    expect(listener).toHaveBeenCalledTimes(2)
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
    // The site's data cleared in another tab
    window.dispatchEvent(new StorageEvent("storage", { key: null }))
    expect(listener).toHaveBeenCalledTimes(4)
    window.dispatchEvent(new StorageEvent("storage", { key: "something-else" }))
    expect(listener).toHaveBeenCalledTimes(4)
    stop()
    rememberJoin(zoom, "video", ZOOM_LINK, NOW)
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }))
    expect(listener).toHaveBeenCalledTimes(4)
  })
})

describe("joinPress: what a Join button needs", () => {
  test("a click (or Enter, or a tap) and the middle button note the meeting; the right button does not", () => {
    const press = joinPress(zoom, "video", ZOOM_LINK)
    press.onAuxClick({ button: 2 })
    expect(localStorage.length).toBe(0)
    press.onAuxClick({ button: 1 })
    expect(recentJoins().map((join) => join.slug)).toEqual(["checkup"])
    clearJoins()
    press.onClick()
    expect(recentJoins().map((join) => [join.slug, join.way, join.href])).toEqual([["checkup", "video", ZOOM_LINK]])
  })

  test("no link: nothing noted", () => {
    joinPress(zoom, "phone", undefined).onClick()
    expect(localStorage.length).toBe(0)
  })
})
