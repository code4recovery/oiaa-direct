import {
  type CSSProperties,
  type FocusEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

import { flushSync } from "react-dom"
import { FaChevronDown } from "react-icons/fa"
import { useTranslation } from "react-i18next"

import { LinkedText } from "@/components/meetings/LinkedText"

function Paragraphs({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((line, index) => (
        <p key={index} dir="auto">
          <LinkedText text={line} />
        </p>
      ))}
    </>
  )
}

/** The notes in full (Full cards and Reading on the list, every look on a meeting's page). */
export function NotesFull({ lines }: { lines: string[] }) {
  if (!lines.length) return null
  return (
    <div className="notes">
      <Paragraphs lines={lines} />
    </div>
  )
}

const SLIDE_MS = 200

const motionReduced = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Slides the notes box from one height to another, its text clipped meanwhile. No slide (null) where the browser
 * cannot animate or the visitor asked their device to reduce motion: the notes then open and close at once.
 */
function slide(box: HTMLElement, from: number, to: number, hold = false): Animation | null {
  if (typeof box.animate !== "function" || motionReduced() || Math.abs(from - to) < 1) return null
  return box.animate(
    [
      { height: `${String(from)}px`, overflow: "hidden" },
      { height: `${String(to)}px`, overflow: "hidden" },
    ],
    { duration: SLIDE_MS, easing: "ease-out", fill: hold ? "forwards" : "none" }
  )
}

interface NotesClampedProps {
  lines: string[]
  /** How many lines show before "Show more" */
  clamp: number
}

/**
 * The notes cut to a few lines; "Show more" opens them in place, inside the card, and only shows when the
 * text really is longer than the cut. The join details are never in here.
 */
export function NotesClamped({ lines, clamp }: NotesClampedProps) {
  const { t } = useTranslation()
  const notesId = useId()
  const notesRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [cut, setCut] = useState(false)
  // The slide: the running animation, the height of the cut notes (where "Show less" slides to), the height
  // "Show more" slides from once the full notes are drawn, and whether "Show less" is sliding
  const sliding = useRef<Animation | null>(null)
  const cutHeight = useRef<number | null>(null)
  const openFrom = useRef<number | null>(null)
  const closing = useRef(false)

  useLayoutEffect(() => {
    const element = notesRef.current
    if (!element || open) return
    const measure = () => {
      setCut(element.scrollHeight > element.clientHeight + 2)
      cutHeight.current = element.getBoundingClientRect().height
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [open, lines])

  // "Show more": the full notes are drawn, then the box slides from the cut height to theirs
  useLayoutEffect(() => {
    const box = notesRef.current
    const from = openFrom.current
    openFrom.current = null
    if (!box || !open || from === null) return
    sliding.current = slide(box, from, box.getBoundingClientRect().height)
  }, [open])

  useEffect(
    () => () => {
      sliding.current?.cancel()
    },
    []
  )

  const toggle = () => {
    const box = notesRef.current
    if (!box) {
      setOpen((value) => !value)
      return
    }
    // A click while the box slides starts from the height it has reached
    const height = box.getBoundingClientRect().height
    sliding.current?.cancel()
    sliding.current = null
    if (!open) {
      openFrom.current = height
      setOpen(true)
      return
    }
    if (closing.current) {
      // "Show less" clicked again while it slides: back to the full notes
      closing.current = false
      sliding.current = slide(box, height, box.getBoundingClientRect().height)
      return
    }
    // "Show less": the full notes slide up to the cut height, and only then are they cut. When their top is
    // already above the screen they are cut at once: the browser then keeps "Show less" where it was on the
    // screen, which it does not do while the box slides, and the reader would be left far below the meeting
    const topAboveScreen = box.getBoundingClientRect().top < 0
    const closeSlide =
      cutHeight.current === null || topAboveScreen ? null : slide(box, height, cutHeight.current, true)
    if (!closeSlide) {
      setOpen(false)
      return
    }
    closing.current = true
    sliding.current = closeSlide
    // Stopped by anything else than this component: the full notes stay, and the next click closes them
    closeSlide.oncancel = () => {
      if (sliding.current !== closeSlide) return
      sliding.current = null
      closing.current = false
    }
    closeSlide.onfinish = () => {
      closing.current = false
      sliding.current = null
      // Cut in the same frame as the slide ends, so the full notes never show again at full height
      flushSync(() => {
        setOpen(false)
      })
      closeSlide.cancel()
    }
  }

  // A link in the hidden part of cut notes can still be reached with Tab: open the notes so it shows.
  const openOnHiddenFocus = (event: FocusEvent<HTMLDivElement>) => {
    const box = notesRef.current
    if (open || !box) return
    if (event.target.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom + 1) setOpen(true)
  }

  if (!lines.length) return null

  return (
    <div className="notes-c" data-open={open}>
      <div
        ref={notesRef}
        id={notesId}
        className={open ? "notes" : "notes is-clamped"}
        // Cut, the paragraphs run on as one text: its direction (and the side of the "…") follows that text,
        // so English notes on the Persian page are not cut at their start
        dir="auto"
        style={{ "--lines": clamp } as CSSProperties}
        onFocus={openOnHiddenFocus}
      >
        <Paragraphs lines={lines} />
      </div>
      {(cut || open) && (
        <div className="notes-foot">
          <button
            type="button"
            className="more"
            aria-expanded={open}
            aria-controls={notesId}
            onClick={toggle}
          >
            <span>{open ? t("show_less") : t("show_more")}</span>
            <FaChevronDown className="ic f-chev" size={12} aria-hidden focusable="false" />
          </button>
        </div>
      )}
    </div>
  )
}
