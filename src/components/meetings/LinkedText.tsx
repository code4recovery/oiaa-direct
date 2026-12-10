import { Fragment } from "react"

import {
  dialBreakParts,
  linkify,
} from "@/utils/linkify"

const withDialBreaks = (text: string) =>
  dialBreakParts(text).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ))

export interface LinkedTextProps {
  text: string
  /** A phone's dial string: allow a line break after each run of commas or # */
  dial?: boolean
}

/** Text typed by a meeting's contact, character for character, with its web and email addresses as links. */
export function LinkedText({ text, dial = false }: LinkedTextProps) {
  const show = (value: string) => (dial ? withDialBreaks(value) : value)
  return (
    <>
      {linkify(text).map((segment, index) =>
        segment.kind === "link" ? (
          <a
            key={index}
            href={segment.href}
            {...(segment.href.startsWith("mailto:")
              ? {}
              : { target: "_blank", rel: "noopener noreferrer" })}
          >
            {show(segment.text)}
          </a>
        ) : (
          <Fragment key={index}>{show(segment.text)}</Fragment>
        )
      )}
    </>
  )
}

export default LinkedText
