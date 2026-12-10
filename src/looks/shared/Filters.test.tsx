import "@/i18n"

import { act } from "react"
import { createRoot } from "react-dom/client"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import type { FilterControls } from "@/components/filters/useFilterControls"

import { FiltersBar } from "./Filters"

// React's act() needs this flag in a test environment
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const handleQueryChange = vi.fn()

const controlsFor = (address: string) =>
  ({
    filterParams: new URLSearchParams(address),
    showScheduled: true,
    selectedDay: "wednesday",
    selectedTimeFrame: "evening",
    categories: [],
    facetsError: false,
    hasActiveFilters: address !== "",
    activeFilterCount: address ? 1 : 0,
    handleQueryChange,
    handleTimeChange: () => undefined,
    handleScheduledChange: () => undefined,
    clearAllFilters: () => undefined,
    retryFacets: () => undefined,
  }) as unknown as FilterControls

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

const show = (address: string) => {
  act(() => {
    root.render(<FiltersBar controls={controlsFor(address)} />)
  })
}
const searchBox = () => {
  const input = container.querySelector<HTMLInputElement>('input[type="search"]')
  if (!input) throw new Error("No search box")
  return input
}
// React watches the input's own value: typing is the element's native setter, then the event
const type = (text: string) => {
  const value = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
  act(() => {
    value?.set?.call(searchBox(), text)
    searchBox().dispatchEvent(new Event("input", { bubbles: true }))
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  handleQueryChange.mockClear()
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  container.remove()
  vi.useRealTimers()
})

describe("the looks' search box", () => {
  test("empties when Clear Filters takes its search out of the address, and sends nothing for that", () => {
    show("nameQuery=zzzzzz")
    expect(searchBox().value).toBe("zzzzzz")
    // Clear Filters (or the Scheduled / Ongoing switch): the address has no search any more
    show("")
    expect(searchBox().value).toBe("")
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(handleQueryChange).not.toHaveBeenCalled()
  })

  test("Back, Forward and Clear Filters: the box shows the address's search, over text not yet sent", () => {
    show("nameQuery=sober")
    type("so")
    show("")
    expect(searchBox().value).toBe("")
    show("nameQuery=step")
    expect(searchBox().value).toBe("step")
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(handleQueryChange).not.toHaveBeenCalled()
  })

  test("its own search arriving in the address leaves what the visitor typed meanwhile", () => {
    show("")
    type("sober")
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(handleQueryChange).toHaveBeenLastCalledWith("sober")
    type("sobriety")
    show("nameQuery=sober")
    expect(searchBox().value).toBe("sobriety")
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(handleQueryChange).toHaveBeenLastCalledWith("sobriety")
  })

  test("still sends what is typed, 300 ms after the last key", () => {
    show("")
    type("sober")
    expect(handleQueryChange).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(handleQueryChange).toHaveBeenCalledOnce()
    expect(handleQueryChange).toHaveBeenCalledWith("sober")
  })

  test("a chip chosen while a search is set leaves the box alone", () => {
    show("nameQuery=sober")
    show("nameQuery=sober&formats=B")
    expect(searchBox().value).toBe("sober")
  })
})
