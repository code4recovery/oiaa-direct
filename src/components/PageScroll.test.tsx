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

import { useFilterParams } from "@/looks/shared/useFilterParams"

import { PageScroll } from "./PageScroll"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// The data router makes a fetch Request for each navigation; jsdom's AbortSignal is not the one Node's Request
// accepts, so the signal is left out here (the tests have no loaders to abort).
const NodeRequest = globalThis.Request
class TestRequest extends NodeRequest {
  constructor(input: RequestInfo | URL, init: RequestInit = {}) {
    super(input, { ...init, signal: undefined })
  }
}

let setFilter: ReturnType<typeof useFilterParams>[1] = () => undefined
function List() {
  const [, setFilterParams] = useFilterParams()
  setFilter = setFilterParams
  return <p>list</p>
}

let y = 0
let frames: FrameRequestCallback[] = []
let scrollTo: ReturnType<typeof vi.fn>
let unmount: () => void = () => {
  // nothing mounted yet
}

const start = async () => {
  const router = createMemoryRouter(
    [
      {
        element: <PageScroll />,
        children: [
          { path: "/", element: <List /> },
          { path: "/group-info/:slug", element: <p>meeting</p> },
        ],
      },
    ],
    { initialEntries: ["/"] }
  )
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await Promise.resolve()
  })
  unmount = () => {
    act(() => {
      root.unmount()
    })
    container.remove()
    router.dispose()
  }
  scrollTo.mockClear()
  return router
}

beforeEach(() => {
  y = 0
  frames = []
  scrollTo = vi.fn((_x: number, to: number) => {
    y = to
  })
  vi.stubGlobal("Request", TestRequest)
  vi.stubGlobal("scrollTo", scrollTo)
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal("cancelAnimationFrame", () => undefined)
  Object.defineProperty(window, "scrollY", { configurable: true, get: () => y })
})

afterEach(() => {
  unmount()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe("PageScroll: where the page stands after a navigation", () => {
  test("a meeting opened from far down the list starts at its top", async () => {
    const router = await start()
    y = 6577
    await act(async () => {
      await router.navigate("/group-info/aa-tampa-nightly-newcomers-5")
    })
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  test("a filter change keeps the page where it is", async () => {
    await start()
    y = 1200
    await act(async () => {
      setFilter(new URLSearchParams("formats=B"))
      await Promise.resolve()
    })
    expect(scrollTo).not.toHaveBeenCalled()
    expect(y).toBe(1200)
  })

  test("Back puts the list where the visitor left it, also after Show more moved the cards", async () => {
    const router = await start()
    y = 6577
    await act(async () => {
      await router.navigate("/group-info/aa-tampa-nightly-newcomers-5")
    })
    expect(y).toBe(0)
    await act(async () => {
      await router.navigate(-1)
    })
    expect(y).toBe(6577)
    // "Show more" is drawn under cut notes after the list is put back, and the browser moves the page with it
    y = 6800
    frames.forEach((frame) => {
      frame(0)
    })
    expect(y).toBe(6577)
  })
})
