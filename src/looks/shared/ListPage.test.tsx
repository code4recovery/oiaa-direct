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
  expect,
  test,
  vi,
} from "vitest"

import type { Meeting } from "@/meetingTypes"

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
