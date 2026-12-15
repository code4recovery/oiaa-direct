import {
  type ReactNode,
  useId,
  useState,
} from "react"

import { DateTime } from "luxon"
import {
  HiOutlineCalendar,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
  HiOutlineClock,
  HiOutlineFunnel,
  HiOutlineMagnifyingGlass,
  HiOutlineXCircle,
} from "react-icons/hi2"
import { useTranslation } from "react-i18next"

import type {
  CategoryFilterEntry,
  FilterControls,
} from "@/components/filters/useFilterControls"
import { useSearchQuery } from "@/components/filters/useSearchQuery"
import { TypeHelp } from "@/looks/shared/parts"
import type { LookFiltersProps } from "@/looks/shared/types"
import { useTypeHelp } from "@/looks/shared/useTypeHelp"
import {
  DAY_KEYS,
  hourlyOptions,
  TIME_FRAME_KEYS,
} from "@/utils/filter-utils"

interface FormProps {
  controls: FilterControls
}

const ic = { className: "cl-ic", size: 18, "aria-hidden": true, focusable: "false" } as const

/** The old page's search box with the plugin's search: from three letters, sent to the meeting service. */
function SearchBox({ controls }: FormProps) {
  const { t } = useTranslation()
  const hintId = useId()
  // The box shows the address's search, also after Back, Forward and Clear Filters (useSearchQuery)
  const { searchQuery, setSearchQuery, showWarning } = useSearchQuery(
    controls.filterParams.get("nameQuery") ?? "",
    controls.handleQueryChange
  )
  return (
    <div className="cl-search">
      <span className="cl-search-ic">
        <HiOutlineMagnifyingGlass {...ic} />
      </span>
      <input
        type="search"
        className="cl-inp"
        value={searchQuery}
        placeholder={t("search_placeholder")}
        aria-label={t("search_placeholder")}
        aria-invalid={showWarning || undefined}
        aria-describedby={showWarning ? hintId : undefined}
        onChange={(event) => {
          setSearchQuery(event.target.value)
        }}
      />
      {showWarning && (
        <p id={hintId} className="cl-hint">
          {t("search_min_chars")}
        </p>
      )}
    </div>
  )
}

function ClearFilters({ controls }: FormProps) {
  const { t } = useTranslation()
  if (!controls.hasActiveFilters) return null
  return (
    <button type="button" className="cl-clear" onClick={controls.clearAllFilters}>
      <HiOutlineXCircle {...ic} />
      <span>{t("clear_filters")}</span>
    </button>
  )
}

/**
 * Scheduled and Ongoing as two filters, one always chosen (two radio buttons to a screen reader), and Clear
 * Filters at the end of the same line, so nothing below moves when it appears.
 */
function WhenLine({ controls }: FormProps) {
  const { t } = useTranslation()
  const name = useId()
  const { showScheduled, handleScheduledChange } = controls
  const choices = [
    { key: "scheduled", scheduled: true },
    { key: "ongoing", scheduled: false },
  ] as const
  return (
    <div className="cl-line">
      <div className="cl-chips" role="radiogroup" aria-label={`${t("scheduled")} / ${t("ongoing")}`}>
        {choices.map((choice) => (
          <label key={choice.key} className="cl-radio">
            <input
              type="radio"
              className="sr"
              name={name}
              checked={showScheduled === choice.scheduled}
              onChange={() => {
                handleScheduledChange(choice.scheduled)
              }}
            />
            <span className="cl-chip">{t(choice.key)}</span>
          </label>
        ))}
      </div>
      <ClearFilters controls={controls} />
    </div>
  )
}

function Select({
  label,
  icon,
  value,
  onChange,
  children,
}: {
  label: string
  icon: ReactNode
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="cl-sel">
      <span className="sr">{label}:</span>
      <select
        className="cl-inp"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
        }}
      >
        {children}
      </select>
      {icon}
    </label>
  )
}

/** Day and Time, drawn as the old page's select; only for scheduled meetings. */
function DayTime({ controls }: FormProps) {
  const { t } = useTranslation()
  const { selectedDay, selectedTimeFrame, handleTimeChange } = controls
  return (
    <div className="cl-fields">
      <Select
        label={t("day")}
        icon={<HiOutlineCalendar {...ic} size={20} />}
        value={selectedDay}
        onChange={(day) => {
          handleTimeChange(day, selectedTimeFrame)
        }}
      >
        {DAY_KEYS.map(({ value, key }) => (
          <option key={value} value={value}>
            {t(key)}
          </option>
        ))}
      </Select>
      <Select
        label={t("time")}
        icon={<HiOutlineClock {...ic} size={20} />}
        value={selectedTimeFrame}
        onChange={(timeFrame) => {
          handleTimeChange(selectedDay, timeFrame)
        }}
      >
        {TIME_FRAME_KEYS.map(({ value, key }) => (
          <option key={value} value={value}>
            {t(key)}
          </option>
        ))}
        <option disabled>──────────</option>
        {hourlyOptions().map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
    </div>
  )
}

/**
 * One group of filters, with no heading drawn (the old page has none); a screen reader hears its name. Under Open
 * and Closed what they mean.
 */
function FilterGroup({ entry }: { entry: CategoryFilterEntry }) {
  const titleId = useId()
  const { lines, describedBy } = useTypeHelp(entry)
  return (
    <div role="group" aria-labelledby={titleId}>
      <h3 id={titleId} className="sr">
        {entry.title}
      </h3>
      <div className="cl-chips">
        {Object.entries(entry.options).map(([code, label]) => (
          <button
            key={code}
            type="button"
            className="cl-chip"
            aria-pressed={entry.selected.includes(code)}
            aria-describedby={describedBy(code)}
            onClick={() => {
              entry.onToggle(code)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <TypeHelp lines={lines} className="cl-type-help" />
    </div>
  )
}

function FiltersFailed({ controls }: FormProps) {
  const { t } = useTranslation()
  return (
    <div className="cl-warn cl-warn--small" role="alert">
      <p>{t("filters_unavailable")}</p>
      <div className="cl-warn-btns">
        <button type="button" className="cl-btn cl-btn--grey" onClick={controls.retryFacets}>
          {t("retry")}
        </button>
      </div>
    </div>
  )
}

/** Where the old page had its time zone select: the visitor's zone, as a line of text. Times are in that zone. */
function ZoneLine() {
  const { t } = useTranslation()
  const zone = DateTime.local().zoneName.replace(/_/g, " ")
  return (
    <p className="cl-zone">
      <HiOutlineClock {...ic} />
      <span>
        {t("your_local_time_label")} <bdi>{zone}</bdi>
      </span>
    </p>
  )
}

/**
 * Classic's filters, as the old page drew its own. From 768px a column on the right that scrolls away with the
 * page. On a phone the search box, then a "Filters" button that opens the rest between the two, as on the old
 * page; the button shows how many filters are set.
 */
export function ClassicFilters({ controls, phone }: LookFiltersProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const groups = controls.categories.filter((entry) => Object.keys(entry.options).length > 0)
  return (
    <aside className="cl-side" aria-label={t("filters")}>
      <div className="cl-filters" role="search">
        <SearchBox controls={controls} />
        <div id={panelId} className="cl-panel" hidden={phone && !open}>
          <WhenLine controls={controls} />
          {controls.showScheduled && <DayTime controls={controls} />}
          {controls.facetsError ? (
            <FiltersFailed controls={controls} />
          ) : (
            groups.map((entry) => <FilterGroup key={entry.key} entry={entry} />)
          )}
          <ZoneLine />
        </div>
        {phone && (
          <button
            type="button"
            className="cl-btn cl-btn--grey cl-open"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => {
              setOpen((value) => !value)
            }}
          >
            <HiOutlineFunnel {...ic} />
            <span>{t("filters")}</span>
            {controls.activeFilterCount > 0 && <span className="cl-badge">{controls.activeFilterCount}</span>}
            {open ? <HiOutlineChevronUp {...ic} /> : <HiOutlineChevronDown {...ic} />}
          </button>
        )}
      </div>
    </aside>
  )
}
