import { useId } from "react"

import { useTranslation } from "react-i18next"

import type { CategoryFilterEntry } from "@/components/filters/useFilterControls"

import { typeHelp } from "./meeting-view"

export interface TypeHelpLine {
  code: string
  /** The button's or the tag's word, "Open" */
  label: string
  /** What it means, "Anyone may attend." */
  text: string
  /** The sentence's id, for the button's aria-describedby */
  id?: string
}

/**
 * What Open and Closed mean, for the Meeting Type group's buttons: one line for each button shown (none for the
 * other groups), and the id of its sentence, so a screen reader reads the sentence after the button's name.
 */
export function useTypeHelp(entry: CategoryFilterEntry) {
  const { t } = useTranslation()
  const baseId = useId()
  const lines: TypeHelpLine[] =
    entry.key === "type"
      ? Object.entries(entry.options).flatMap(([code, label]) => {
          const text = typeHelp(t, code)
          return text ? [{ code, label, text, id: `${baseId}${code}` }] : []
        })
      : []
  const describedBy = (code: string) => lines.find((line) => line.code === code)?.id
  return { lines, describedBy }
}
