import "@/i18n"

import { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router"
import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest"

import { RouteError } from "@/components/RouteError"
import { LookContext } from "@/looks/look-context"
import { lookFor } from "@/looks/looks"
import { logError } from "@/utils/logger"

vi.mock("@/utils/logger", () => ({ logError: vi.fn() }))

const navigate = vi.fn()
const revalidate = vi.fn()
const failure = new Error("Central-Query answered 500")

// The error page as the route's error boundary shows it, on a meeting's page that failed to load
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useRouteError: () => failure,
  useLocation: () => ({ pathname: "/group-info/a-meeting", search: "", hash: "", state: null, key: "first" }),
  useNavigate: () => navigate,
  useNavigation: () => ({ state: "idle" }),
  useRevalidator: () => ({ revalidate, state: "idle" }),
}))

// React's act() needs this flag in a test environment
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

/** The error page in a look: one of the three that draw the shared states, or Classic */
const show = (look: string) => {
  act(() => {
    root.render(
      <LookContext.Provider value={lookFor(look)}>
        <MemoryRouter>
          <RouteError />
        </MemoryRouter>
      </LookContext.Provider>
    )
  })
}

const retryButton = (box: string) => {
  const retry = [...container.querySelectorAll<HTMLButtonElement>(`${box} button`)].find(
    (button) => button.textContent === "Retry"
  )
  if (!retry) throw new Error("No Retry button")
  return retry
}

const expectSameAddressAgain = () => {
  expect(navigate).toHaveBeenCalledOnce()
  expect(navigate).toHaveBeenCalledWith(
    { pathname: "/group-info/a-meeting", search: "" },
    { replace: true, preventScrollReset: true }
  )
  expect(revalidate).not.toHaveBeenCalled()
}

beforeEach(() => {
  navigate.mockClear()
  revalidate.mockClear()
  vi.mocked(logError).mockClear()
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  container.remove()
})

test("the error goes to Sentry, and the page offers Retry and the way back", () => {
  show("full-cards")
  expect(logError).toHaveBeenCalledWith(failure, "route error")
  expect([...container.querySelectorAll(".warn :is(button, a)")].map((control) => control.textContent)).toEqual([
    "Retry",
    "Back to Meetings",
  ])
})

test("Retry visits the same address again", () => {
  // Not a revalidation: the loaders answer at once (the meeting comes later, through <Await>), so React
  // Router's error boundary never sees a revalidation in progress and would keep the error for good.
  // The visitor saw a Retry button that asked the meeting service again and changed nothing on screen.
  show("full-cards")
  const retry = retryButton(".warn")
  act(() => {
    retry.click()
  })
  expectSameAddressAgain()
})

test("in Classic: Back to Meetings above the old page's error box, whose Retry does the same", () => {
  show("classic")
  expect(logError).toHaveBeenCalledWith(failure, "route error")
  expect([...container.querySelectorAll(".wrap > *")].map((part) => part.className)).toEqual([
    "cl-btn cl-btn--grey cl-back",
    "cl-warn cl-col",
  ])
  expect(container.querySelector(".cl-back")?.textContent).toBe("Back to Meetings")
  expect(container.querySelector(".cl-warn")?.getAttribute("role")).toBe("alert")
  const retry = retryButton(".cl-warn")
  act(() => {
    retry.click()
  })
  expectSameAddressAgain()
})
