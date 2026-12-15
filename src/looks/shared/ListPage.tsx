import {
  Suspense,
  useEffect,
  useState,
} from "react"

import { useTranslation } from "react-i18next"
import {
  Await,
  useLocation,
  useRevalidator,
} from "react-router"

import { useFilterControls } from "@/components/filters/useFilterControls"
import { getMeetingsSummary } from "@/utils/meetings-utils"

import {
  FiltersBar,
  FiltersPhone,
  FiltersSide,
} from "./Filters"
import { statesOf } from "./look-states"
import { ReturnToMeeting } from "./ReturnToMeeting"
import type {
  LookDefinition,
  MeetingsListResult,
} from "./types"
import { useFilterParams } from "./useFilterParams"
import {
  PHONE,
  useMediaQuery,
} from "./useMediaQuery"

const PAGE_SIZE = 25

// How many meetings each visit of the list had drawn, by the visit's key in the browser's history. Back from
// a meeting's page draws as many again: the page is as long as the visitor left it, so it returns to the same
// meeting (components/PageScroll.tsx) and not to the end of the first 25. A new visit or filter starts at 25.
const drawnByVisit = new Map<string, number>()

interface ListResultProps {
  look: LookDefinition
  data: MeetingsListResult
  onRetry: () => void
  onClear?: () => void
}

function ListResult({ look, data, onRetry, onClear }: ListResultProps) {
  const { t } = useTranslation()
  const { key: visit } = useLocation()
  const [visibleCount, setVisibleCount] = useState(() => drawnByVisit.get(visit) ?? PAGE_SIZE)
  const total = data.meetings.length

  useEffect(() => {
    drawnByVisit.set(visit, visibleCount)
  }, [visit, visibleCount])

  // 25 more meetings each time the visitor scrolls near the end of the page, as before
  useEffect(() => {
    const handleScroll = () => {
      if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 100) {
        if (visibleCount < total) {
          setVisibleCount((previous) => previous + PAGE_SIZE)
        }
      }
    }
    window.addEventListener("scroll", handleScroll)
    return () => {
      window.removeEventListener("scroll", handleScroll)
    }
  }, [visibleCount, total])

  const states = statesOf(look)
  if (data.loadFailed) return <states.ListFailed onRetry={onRetry} />
  if (!total) return <states.NoResults onClear={onClear} />

  const shown = Math.min(visibleCount, total)
  return (
    <>
      <div className="summary">
        <h2>
          {t("meetings")}
          <span className="summary-count">{getMeetingsSummary(t, total)}</span>
        </h2>
      </div>
      <look.List meetings={data.meetings} visibleCount={shown} />
    </>
  )
}

/**
 * The list page in a look: first "Return to a meeting" after a Join press, full width, then the filters and the
 * list, where the cards of the meetings in that box are marked. The filters and the heading show at once; while the
 * meetings load (on the first visit and after every filter change) the look's placeholders stand in their place.
 */
export function ListPage({ look, list }: { look: LookDefinition; list: Promise<MeetingsListResult> }) {
  return (
    <ReturnToMeeting look={look}>
      <FiltersAndList look={look} list={list} />
    </ReturnToMeeting>
  )
}

function FiltersAndList({ look, list }: { look: LookDefinition; list: Promise<MeetingsListResult> }) {
  const [filterParams, setFilterParams] = useFilterParams()
  const controls = useFilterControls(filterParams, setFilterParams)
  const phone = useMediaQuery(PHONE)
  const form = phone ? "phone" : look.filters
  const revalidator = useRevalidator()

  // Retry asks for the list again at the same address. Once the new answer is on its way the list gets a new
  // boundary, so the placeholders show in place of the error box, as after a filter choice.
  const [retry, setRetry] = useState<{ failed: Promise<MeetingsListResult> | null; count: number }>({
    failed: null,
    count: 0,
  })
  if (retry.failed && retry.failed !== list) setRetry({ failed: null, count: retry.count + 1 })
  const onRetry = () => {
    setRetry((current) => ({ ...current, failed: list }))
    void revalidator.revalidate()
  }

  const results = (
    <div className="main">
      {/* A new boundary per filter choice and per Retry, so the placeholders show instead of the old list */}
      <Suspense key={`${filterParams.toString()} ${String(retry.count)}`} fallback={<look.ListLoading />}>
        <Await resolve={list}>
          {(data: MeetingsListResult) => (
            <ListResult
              look={look}
              data={data}
              onRetry={onRetry}
              onClear={controls.hasActiveFilters ? controls.clearAllFilters : undefined}
            />
          )}
        </Await>
      </Suspense>
    </div>
  )

  if (look.filters === "own") {
    // The look draws its own filters: above the list on a phone, beside it from 768px
    return phone ? (
      <div className="layout layout--own layout--phone">
        <look.Filters controls={controls} phone />
        {results}
      </div>
    ) : (
      <div className="layout layout--own">
        {results}
        <look.Filters controls={controls} phone={false} />
      </div>
    )
  }
  if (form === "phone") {
    return (
      <div className="layout layout--phone">
        <FiltersPhone controls={controls} />
        {results}
      </div>
    )
  }
  if (form === "top") {
    return (
      <div className="layout layout--top">
        <FiltersBar controls={controls} />
        {results}
      </div>
    )
  }
  return (
    <div className="layout layout--side">
      {results}
      <FiltersSide controls={controls} />
    </div>
  )
}
