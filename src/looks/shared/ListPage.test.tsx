import "@/i18n"

import { act } from "react"
import { createRoot } from "react-dom/client"
import {
  createMemoryRouter,
  RouterProvider,
  useLoaderData,
} from "react-router"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import type { Meeting } from "@/meetingTypes"
import {
  getCurrentDay,
  getCurrentTimeFrame,
} from "@/utils/filter-utils"

import { ListPage } from "./ListPage"
import type {
  LookDefinition,
  MeetingsListResult,
} from "./types"

// The filters' chips come from the meeting service; this test is about the list
vi.mock("@/hooks/useFacets", () => {
  const none = { types: {}, formats: {}, features: {}, communities: {}, languages: {} }
  return { useFacets: () => ({ scheduledFacets: none, unscheduledFacets: none, error: false, retry: () => undefined }) }
})

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// The data router makes a fetch Request for each navigation; jsdom's AbortSignal is not the one Node's Request
// accepts, so the signal is left out here (as in components/PageScroll.test.tsx).
const NodeRequest = globalThis.Request
class TestRequest extends NodeRequest {
  constructor(input: RequestInfo | URL, init: RequestInit = {}) {
    super(input, { ...init, signal: undefined })
  }
}

// A look that only says how many meetings it was told to draw
const look: LookDefinition = {
  id: "reading",
  filters: "top",
  List: ({ visibleCount }) => <p className="drawn">{visibleCount}</p>,
  ListLoading: () => <p className="loading">loading</p>,
  MeetingPage: () => null,
}

const sixty: MeetingsListResult = {
  meetings: Array.from({ length: 60 }, (_, index) => ({ slug: `m-${String(index)}`, name: `Meeting ${String(index)}` }) as Meeting),
  loadFailed: false,
}

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>
let router: ReturnType<typeof createMemoryRouter>

const drawn = () => container.querySelector(".drawn")?.textContent
// jsdom lays nothing out, so every scroll counts as "near the end of the page"
const scrollToTheEnd = async () => {
  await act(async () => {
    window.dispatchEvent(new Event("scroll"))
    await Promise.resolve()
  })
}
const go = async (to: string | number) => {
  await act(async () => {
    await router.navigate(to as string)
    await Promise.resolve()
  })
}

beforeEach(async () => {
  vi.stubGlobal("Request", TestRequest)
  vi.stubGlobal("scrollTo", () => undefined)
  const list = Promise.resolve(sixty)
  router = createMemoryRouter(
    [
      { path: "/", element: <ListPage look={look} list={list} /> },
      { path: "/group-info/:slug", element: <p className="meeting">meeting</p> },
    ],
    { initialEntries: ["/"] }
  )
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await Promise.resolve()
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  container.remove()
  router.dispose()
  vi.unstubAllGlobals()
})

test("Back from a meeting's page draws as many meetings as the visitor had loaded", async () => {
  expect(drawn()).toBe("25")
  await scrollToTheEnd()
  expect(drawn()).toBe("50")

  // The visitor opens the 40th meeting, then presses Back: it must be on the page again
  await go("/group-info/m-39")
  expect(container.querySelector(".meeting")).not.toBeNull()
  await go(-1)
  expect(drawn()).toBe("50")
})

test("a new visit and a new filter start again at 25", async () => {
  await go("/?nameQuery=sober")
  expect(drawn()).toBe("25")
  await scrollToTheEnd()
  expect(drawn()).toBe("50")
  // another filter
  await go("/?nameQuery=sober&formats=B")
  expect(drawn()).toBe("25")
  // the same list again, by a link and not by Back
  await go("/group-info/m-3")
  await go("/?nameQuery=sober")
  expect(drawn()).toBe("25")
})

test("Retry after a failed answer shows the placeholders until the new answer comes", async () => {
  act(() => {
    root.unmount()
  })
  router.dispose()
  let finish: (result: MeetingsListResult) => void = () => undefined
  const answers = [
    Promise.resolve<MeetingsListResult>({ meetings: [], loadFailed: true }),
    new Promise<MeetingsListResult>((resolve) => {
      finish = resolve
    }),
  ]
  function Page() {
    const { list } = useLoaderData<{ list: Promise<MeetingsListResult> }>()
    return <ListPage look={look} list={list} />
  }
  router = createMemoryRouter([{ path: "/", element: <Page />, loader: () => ({ list: answers.shift() }) }], {
    initialEntries: ["/"],
  })
  root = createRoot(container)
  const settle = async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await Promise.resolve()
  })
  await settle()
  const retry = () => [...container.querySelectorAll("button")].find((button) => button.textContent === "Retry")
  expect(retry()).toBeDefined()

  await act(async () => {
    retry()?.click()
    await Promise.resolve()
  })
  await settle()
  expect(retry()).toBeUndefined()
  expect(container.querySelector(".loading")).not.toBeNull()

  await act(async () => {
    finish(sixty)
    await Promise.resolve()
  })
  await settle()
  expect(container.querySelector(".loading")).toBeNull()
  expect(drawn()).toBeDefined()
})

test("a new answer at the same address without Retry keeps the list on screen until it comes", async () => {
  act(() => {
    root.unmount()
  })
  router.dispose()
  let finish: (result: MeetingsListResult) => void = () => undefined
  const answers = [
    Promise.resolve(sixty),
    new Promise<MeetingsListResult>((resolve) => {
      finish = resolve
    }),
  ]
  function Page() {
    const { list } = useLoaderData<{ list: Promise<MeetingsListResult> }>()
    return <ListPage look={look} list={list} />
  }
  router = createMemoryRouter([{ path: "/", element: <Page />, loader: () => ({ list: answers.shift() }) }], {
    initialEntries: ["/"],
  })
  root = createRoot(container)
  const settle = async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await Promise.resolve()
  })
  await settle()
  expect(drawn()).toBeDefined()

  // The search box sends one or two letters: the address stays, the loader asks again
  await go("/")
  await settle()
  expect(container.querySelector(".loading")).toBeNull()
  expect(drawn()).toBeDefined()
  await act(async () => {
    finish(sixty)
    await Promise.resolve()
  })
  await settle()
  expect(drawn()).toBeDefined()
})

describe("Back and Forward: every control shows the filter of the address, as the list does", () => {
  const today = getCurrentDay()
  const otherDay = today === "saturday" ? "sunday" : "saturday"
  const otherTimeFrame = getCurrentTimeFrame() === "night" ? "morning" : "night"

  const settle = async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
  const selects = () => [...container.querySelectorAll<HTMLSelectElement>(".fbar select")]
  const choose = async (index: number, value: string) => {
    await act(async () => {
      const element = selects()[index]
      element.value = value
      element.dispatchEvent(new Event("change", { bubbles: true }))
      await Promise.resolve()
    })
    await settle()
  }
  const toggle = () => {
    const element = container.querySelector<HTMLButtonElement>(".fbar button.sw")
    if (!element) throw new Error("No Scheduled / Ongoing toggle")
    return element
  }
  const searchBox = () => {
    const element = container.querySelector<HTMLInputElement>('.fbar input[type="search"]')
    if (!element) throw new Error("No search box")
    return element
  }
  const type = async (text: string) => {
    const value = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
    await act(async () => {
      value?.set?.call(searchBox(), text)
      searchBox().dispatchEvent(new Event("input", { bubbles: true }))
      await Promise.resolve()
    })
  }
  const address = () => router.state.location.search

  test("the day and the time frame", async () => {
    expect(selects().map((element) => element.value)).toEqual([today, getCurrentTimeFrame()])
    await choose(0, otherDay)
    await choose(1, otherTimeFrame)
    expect(address()).toContain("start=")
    expect(selects().map((element) => element.value)).toEqual([otherDay, otherTimeFrame])

    await go(-1)
    expect(selects().map((element) => element.value)).toEqual([otherDay, getCurrentTimeFrame()])
    await go(-1)
    expect(address()).toBe("")
    expect(selects().map((element) => element.value)).toEqual([today, getCurrentTimeFrame()])
    await go(1)
    expect(selects().map((element) => element.value)).toEqual([otherDay, getCurrentTimeFrame()])
  })

  test("an hour chosen in the Time list", async () => {
    await choose(1, "07:00")
    expect(selects()[1].value).toBe("07:00")
    await go(-1)
    await go(1)
    expect(selects()[1].value).toBe("07:00")
  })

  test("the Scheduled / Ongoing toggle", async () => {
    await act(async () => {
      toggle().click()
      await Promise.resolve()
    })
    await settle()
    expect(address()).toBe("?scheduled=false")
    expect(toggle().getAttribute("aria-checked")).toBe("true")
    expect(selects()).toHaveLength(0)

    await go(-1)
    expect(toggle().getAttribute("aria-checked")).toBe("false")
    expect(selects()).toHaveLength(2)
    await go(1)
    expect(toggle().getAttribute("aria-checked")).toBe("true")
  })

  test("the search box", async () => {
    await go("/?nameQuery=sober")
    await go("/?nameQuery=step")
    expect(searchBox().value).toBe("step")
    await go(-1)
    expect(searchBox().value).toBe("sober")
    await go(-1)
    expect(searchBox().value).toBe("")
    await go(1)
    expect(searchBox().value).toBe("sober")
  })

  test("what the visitor types reaches the address and stays in the box; Back takes it out", async () => {
    await type("sober")
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350))
    })
    await settle()
    expect(address()).toBe("?nameQuery=sober")
    expect(searchBox().value).toBe("sober")
    await go(-1)
    expect(searchBox().value).toBe("")
  })
})
