import {
  useId,
  useState,
} from "react"

import {
  FaChevronDown,
  FaFilter,
  FaSearch,
  FaTimes,
} from "react-icons/fa"
import { useTranslation } from "react-i18next"

import {
  type CategoryFilterEntry,
  chosenChipCount,
  type FilterControls,
} from "@/components/filters/useFilterControls"
import { useSearchQuery } from "@/components/filters/useSearchQuery"
import {
  DAY_KEYS,
  hourlyOptions,
  TIME_FRAME_KEYS,
} from "@/utils/filter-utils"

import { TypeHelp } from "./parts"
import {
  RetryButton,
  WarnBox,
} from "./states"
import { useTypeHelp } from "./useTypeHelp"

interface FormProps {
  controls: FilterControls
}

const chevron = <FaChevronDown className="ic f-chev" size={12} aria-hidden focusable="false" />

function SearchBox({ controls }: FormProps) {
  const { t } = useTranslation()
  const hintId = useId()
  // The box shows the address's search, also after Back, Forward and Clear Filters (useSearchQuery)
  const { searchQuery, setSearchQuery, showWarning } = useSearchQuery(
    controls.filterParams.get("nameQuery") ?? "",
    controls.handleQueryChange
  )
  return (
    <div className="f-search">
      <span className="f-search-ic">
        <FaSearch size={16} aria-hidden focusable="false" />
      </span>
      <input
        type="search"
        className="inp"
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
        <p id={hintId} className="f-hint">
          {t("search_min_chars")}
        </p>
      )}
    </div>
  )
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: React.ReactNode
}) {
  return (
    <label className="f-field">
      <span className="f-field-label">{label}:</span>
      <span className="selwrap">
        <select
          className="inp"
          value={value}
          onChange={(event) => {
            onChange(event.target.value)
          }}
        >
          {children}
        </select>
        {chevron}
      </span>
    </label>
  )
}

/** Day and Time, only for scheduled meetings. */
function DayTimeFields({ controls }: FormProps) {
  const { t } = useTranslation()
  if (!controls.showScheduled) return null
  const { selectedDay, selectedTimeFrame, handleTimeChange } = controls
  return (
    <>
      <SelectField
        label={t("day")}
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
      </SelectField>
      <SelectField
        label={t("time")}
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
      </SelectField>
    </>
  )
}

/** Scheduled / Ongoing: the knob on the start side is Scheduled. */
function ScheduledToggle({ controls }: FormProps) {
  const { t } = useTranslation()
  const { showScheduled, handleScheduledChange } = controls
  return (
    <div className="f-toggle" role="group" aria-label={`${t("scheduled")} / ${t("ongoing")}`}>
      <span className={showScheduled ? "on" : undefined} aria-hidden>
        {t("scheduled")}
      </span>
      <button
        type="button"
        className="sw"
        role="switch"
        aria-checked={!showScheduled}
        aria-label={t("ongoing")}
        onClick={() => {
          handleScheduledChange(!showScheduled)
        }}
      >
        <span className="sw-knob" />
      </button>
      <span className={showScheduled ? undefined : "on"} aria-hidden>
        {t("ongoing")}
      </span>
    </div>
  )
}

/** A group's chips; under Open and Closed what they mean. */
function Chips({ entry }: { entry: CategoryFilterEntry }) {
  const { lines, describedBy } = useTypeHelp(entry)
  return (
    <>
      <div className="fchips">
        {Object.entries(entry.options).map(([code, label]) => (
          <button
            key={code}
            type="button"
            className="fchip"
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
      <TypeHelp lines={lines} className="f-help" />
    </>
  )
}

function ChipGroups({ controls }: FormProps) {
  return (
    <>
      {controls.categories.map((entry) => (
        <div key={entry.key} className="f-group" role="group" aria-label={entry.title}>
          <h3 className="f-group-title">{entry.title}</h3>
          <Chips entry={entry} />
        </div>
      ))}
    </>
  )
}

function FacetsError({ controls }: FormProps) {
  const { t } = useTranslation()
  return (
    <WarnBox message={t("filters_unavailable")}>
      <RetryButton onRetry={controls.retryFacets} />
    </WarnBox>
  )
}

function ClearButton({ controls }: FormProps) {
  const { t } = useTranslation()
  if (!controls.hasActiveFilters) return null
  return (
    <button type="button" className="btn btn-text f-clear" onClick={controls.clearAllFilters}>
      <FaTimes className="ic" size={14} aria-hidden focusable="false" />
      <span>{t("clear_filters")}</span>
    </button>
  )
}

/** Full cards and Join panel, from 768px: a column on the right that stays in view while the list scrolls. */
export function FiltersSide({ controls }: FormProps) {
  const { t } = useTranslation()
  return (
    <aside className="side" aria-label={t("filters")}>
      <SearchBox controls={controls} />
      <ScheduledToggle controls={controls} />
      <ClearButton controls={controls} />
      <h2 className="f-title">{t("filters")}</h2>
      <DayTimeFields controls={controls} />
      {controls.facetsError ? <FacetsError controls={controls} /> : <ChipGroups controls={controls} />}
    </aside>
  )
}

/** Reading, from 768px: one bar on top; the chips open in a panel under it, in the page. */
export function FiltersBar({ controls }: FormProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const chips = chosenChipCount(controls.filterParams)
  return (
    <>
      <div className="fbar" role="search">
        <SearchBox controls={controls} />
        <DayTimeFields controls={controls} />
        <ScheduledToggle controls={controls} />
        <button
          type="button"
          className="btn btn-outline f-more"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            setOpen((value) => !value)
          }}
        >
          <FaFilter className="ic" size={14} aria-hidden focusable="false" />
          <span>{t("filters")}</span>
          {chips > 0 && <span className="badge">{chips}</span>}
          {chevron}
        </button>
        <ClearButton controls={controls} />
      </div>
      <div id={panelId} className="fpanel" hidden={!open}>
        {controls.facetsError ? <FacetsError controls={controls} /> : <ChipGroups controls={controls} />}
      </div>
    </>
  )
}

function PhoneSection({
  title,
  count,
  children,
}: {
  title: string
  count?: number
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  return (
    <div className="fsec">
      <button
        type="button"
        className="fsec-h"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => {
          setOpen((value) => !value)
        }}
      >
        <span>
          {title}
          {count ? <span className="badge">{count}</span> : null}
        </span>
        {chevron}
      </button>
      <div id={bodyId} className="fsec-b" hidden={!open}>
        {children}
      </div>
    </div>
  )
}

/** Every look on a phone: search, a "Filters" button that opens the rest in the page, Clear Filters. */
export function FiltersPhone({ controls }: FormProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  return (
    <div className="fphone" role="search">
      <SearchBox controls={controls} />
      <button
        type="button"
        className="btn btn-outline f-more"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((value) => !value)
        }}
      >
        <FaFilter className="ic" size={14} aria-hidden focusable="false" />
        <span>{t("filters")}</span>
        <span className="badge">{controls.activeFilterCount}</span>
        {chevron}
      </button>
      <ClearButton controls={controls} />
      <div id={panelId} className="fphone-panel" hidden={!open}>
        <ScheduledToggle controls={controls} />
        {controls.facetsError ? (
          <FacetsError controls={controls} />
        ) : (
          <>
            {controls.showScheduled && (
              <PhoneSection title={t("filter_day_time")}>
                <DayTimeFields controls={controls} />
              </PhoneSection>
            )}
            {controls.categories.map((entry) => (
              <PhoneSection key={entry.key} title={entry.title} count={entry.selected.length}>
                <Chips entry={entry} />
              </PhoneSection>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
