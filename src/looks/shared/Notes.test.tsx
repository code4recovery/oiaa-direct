import "@/i18n"

import { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import { NotesClamped } from "./Notes"

const render = (element: React.ReactElement) => {
  const box = document.createElement("div")
  box.innerHTML = renderToStaticMarkup(element)
  return box
}

describe("NotesClamped", () => {
  test("cut notes take their reading direction from their own text, not the page's", () => {
    // On the Persian page (right to left) most notes are English or Russian. Cut to a few lines, the
    // paragraphs run on as one text, so the box itself needs dir="auto": with the page's direction the "…"
    // lands on the left and covers the first letters of the last line ("…роходят" for "проходят").
    const box = render(
      <div dir="rtl">
        <NotesClamped lines={["Мы - международная круглосуточная русскоязычная Зум-группа АА."]} clamp={3} />
      </div>
    )
    const cut = box.querySelector(".notes.is-clamped")
    expect(cut?.getAttribute("dir")).toBe("auto")
    expect([...box.querySelectorAll(".notes p")].map((p) => p.getAttribute("dir"))).toEqual(["auto"])
  })
})

// React's act() needs this flag in a test environment
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe("NotesClamped, Show more and Show less", () => {
  // jsdom lays nothing out and animates nothing: the cut box is 42px tall, the full notes 300px, and the
  // browser's animate() is a stand-in that records what it was asked
  const CUT = 42
  const FULL = 300
  let reduceMotion = false
  // The height the box has reached mid-slide, read once (the next read is after the slide was stopped)
  let midSlide: number | null = null
  // Where the notes box starts on the screen (below 0: scrolled past its top)
  let boxTop = 0
  let unmounted = false
  const animations: {
    box: Element
    keyframes: Keyframe[]
    options: KeyframeAnimationOptions
    animation: Animation
    cancel: ReturnType<typeof vi.fn>
  }[] = []
  let container: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(() => {
    reduceMotion = false
    midSlide = null
    boxTop = 0
    unmounted = false
    animations.length = 0
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("notes") ? FULL : 0
    })
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("is-clamped") ? CUT : 0
    })
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      let height = this.classList.contains("is-clamped") ? CUT : FULL
      if (midSlide !== null) {
        height = midSlide
        midSlide = null
      }
      const top = this.classList.contains("notes") ? boxTop : 0
      return { top, bottom: top + height, left: 0, right: 600, width: 600, height, x: 0, y: top, toJSON: () => ({}) } as DOMRect
    })
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({
        matches: query.includes("reduce") && reduceMotion,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    })
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value: function (this: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
        const cancel = vi.fn()
        const animation = { cancel, onfinish: null, oncancel: null } as unknown as Animation
        animations.push({ box: this, keyframes, options, animation, cancel })
        return animation
      },
    })
    container = document.createElement("div")
    document.body.append(container)
    root = createRoot(container)
    act(() => {
      root.render(<NotesClamped lines={["A long first paragraph.", "A second one."]} clamp={2} />)
    })
  })

  afterEach(() => {
    if (!unmounted) {
      act(() => {
        root.unmount()
      })
    }
    container.remove()
    vi.restoreAllMocks()
    // Both were put on for these tests only
    Reflect.deleteProperty(HTMLElement.prototype, "animate")
    Reflect.deleteProperty(window, "matchMedia")
  })

  const button = () => {
    const found = container.querySelector<HTMLButtonElement>("button.more")
    if (!found) throw new Error("No Show more")
    return found
  }
  const click = () => {
    act(() => {
      button().click()
    })
  }
  const isOpen = () => container.querySelector(".notes-c")?.getAttribute("data-open")

  test("Show more draws the full notes and slides the box open from the cut height", () => {
    click()
    expect(isOpen()).toBe("true")
    expect(button().getAttribute("aria-expanded")).toBe("true")
    expect(animations).toHaveLength(1)
    const [{ box, keyframes, options }] = animations
    expect(box.classList.contains("notes")).toBe(true)
    expect(keyframes.map((frame) => frame.height)).toEqual(["42px", "300px"])
    expect(keyframes.every((frame) => frame.overflow === "hidden")).toBe(true)
    expect(options.duration).toBeGreaterThan(0)
  })

  test("Show less slides the full notes up, and cuts them only when the slide ends", () => {
    click()
    click()
    expect(animations).toHaveLength(2)
    const { keyframes, options, animation, cancel } = animations[1]
    expect(keyframes.map((frame) => frame.height)).toEqual(["300px", "42px"])
    expect(options.fill).toBe("forwards")
    expect(isOpen()).toBe("true")
    act(() => {
      animation.onfinish?.call(animation, new Event("finish") as AnimationPlaybackEvent)
    })
    expect(isOpen()).toBe("false")
    expect(button().textContent).toContain("Show more")
    expect(cancel).toHaveBeenCalled()
  })

  test("a second click while Show less slides goes back to the full notes", () => {
    click()
    click()
    midSlide = 170
    click()
    expect(isOpen()).toBe("true")
    expect(button().getAttribute("aria-expanded")).toBe("true")
    expect(animations[1].cancel).toHaveBeenCalled()
    expect(animations).toHaveLength(3)
    expect(animations[2].keyframes.map((frame) => frame.height)).toEqual(["170px", "300px"])
  })

  test("Show less with the top of the notes above the screen cuts them at once, so the browser keeps the place", () => {
    click()
    boxTop = -900
    click()
    expect(isOpen()).toBe("false")
    expect(animations).toHaveLength(1)
  })

  test("a slide stopped from outside leaves the full notes, and the next click closes them", () => {
    click()
    click()
    const { animation } = animations[1]
    act(() => {
      animation.oncancel?.call(animation, new Event("cancel") as AnimationPlaybackEvent)
    })
    expect(isOpen()).toBe("true")
    click()
    expect(animations).toHaveLength(3)
    expect(animations[2].keyframes.map((frame) => frame.height)).toEqual(["300px", "42px"])
  })

  test("leaving the page while the notes slide stops the slide", () => {
    click()
    act(() => {
      root.unmount()
    })
    unmounted = true
    expect(animations[0].cancel).toHaveBeenCalled()
  })

  test("a browser that cannot animate opens and closes the notes at once", () => {
    Reflect.deleteProperty(HTMLElement.prototype, "animate")
    click()
    expect(isOpen()).toBe("true")
    click()
    expect(isOpen()).toBe("false")
    expect(animations).toHaveLength(0)
  })

  test("with reduce motion on, the notes open and close at once", () => {
    reduceMotion = true
    click()
    expect(isOpen()).toBe("true")
    click()
    expect(isOpen()).toBe("false")
    expect(animations).toHaveLength(0)
  })
})
