import {
  useCallback,
  useState,
} from "react"

import { useTranslation } from "react-i18next"
import type { SetURLSearchParams } from "react-router"

import {
  type FacetOptions,
  useFacets,
} from "@/hooks/useFacets"
import type { CategoryKey } from "@/meetingTypes"
import {
  getCurrentDay,
  getCurrentTimeFrame,
  isScheduledMode,
  updateQueryParams,
  updateScheduledParam,
  updateTimeParams,
} from "@/utils/filter-utils"
import { toggleArrayElement } from "@/utils/meetings-utils"

export interface CategoryFilterEntry {
  key: CategoryKey
  title: string
  options: Record<string, string>
  selected: string[]
  onToggle: (x: string) => void
}

const CATEGORY_PARAMS = ["features", "formats", "type", "communities", "languages"]

export function getActiveFiltersStatus(
  filterParams: URLSearchParams,
  selectedDay: string,
  defaultDay: string,
  selectedTimeFrame: string,
  defaultTimeFrame: string
) {
  const filterCounts = CATEGORY_PARAMS.map((key) => filterParams.getAll(key).length)
  const isScheduled = isScheduledMode(filterParams)
  const totalCount =
    (filterParams.get("nameQuery") ? 1 : 0) +
    (!isScheduled ? 1 : 0) +
    (isScheduled && selectedDay !== defaultDay ? 1 : 0) +
    (isScheduled && selectedTimeFrame !== defaultTimeFrame ? 1 : 0) +
    filterCounts.reduce((a, b) => a + b, 0)
  return {
    count: totalCount,
    hasActive: totalCount > 0,
  }
}

/** Number of chips chosen in the five groups (the badge on the "Filters" button of the bar). */
export const chosenChipCount = (filterParams: URLSearchParams) =>
  CATEGORY_PARAMS.reduce((sum, key) => sum + filterParams.getAll(key).length, 0)

/**
 * The state and handlers behind the filters: search, Scheduled / Ongoing, day and time, the five groups of
 * chips, Clear Filters. Every choice goes into the page's address (useSearchParams). Shared by Filter.tsx
 * and the looks' filter forms, so every form behaves the same.
 */
export function useFilterControls(
  filterParams: URLSearchParams,
  sendFilterSelectionsToParent: SetURLSearchParams
) {
  const { t } = useTranslation()
  const {
    scheduledFacets,
    unscheduledFacets,
    error: facetsError,
    retry: retryFacets,
  } = useFacets()
  const defaultDay = getCurrentDay()
  const defaultTimeFrame = getCurrentTimeFrame()

  const [selectedDay, setSelectedDay] = useState<string>(defaultDay)
  const [selectedTimeFrame, setSelectedTimeFrame] =
    useState<string>(defaultTimeFrame)
  const [showScheduled, setShowScheduled] = useState<boolean>(
    isScheduledMode(filterParams)
  )

  const facetOptions: FacetOptions = showScheduled ? scheduledFacets : unscheduledFacets

  const { count: activeFilterCount, hasActive: hasActiveFilters } =
    getActiveFiltersStatus(
      filterParams,
      selectedDay,
      defaultDay,
      selectedTimeFrame,
      defaultTimeFrame
    )

  const handleQueryChange = useCallback(
    (query: string) => {
      sendFilterSelectionsToParent((prev: URLSearchParams) =>
        updateQueryParams(prev, query)
      )
    },
    [sendFilterSelectionsToParent]
  )

  const handleTimeChange = (day: string, timeFrame: string) => {
    setSelectedDay(day)
    setSelectedTimeFrame(timeFrame)
    sendFilterSelectionsToParent((prev: URLSearchParams) =>
      updateTimeParams(prev, day, timeFrame)
    )
  }

  const handleToggle = (category: string) => (chosen: string) => {
    sendFilterSelectionsToParent((prev: URLSearchParams) => {
      const newOptions = toggleArrayElement(
        filterParams.getAll(category),
        chosen
      )
      prev.delete(category)
      newOptions.forEach((option) => {
        prev.append(category, option)
      })
      return prev
    })
  }

  const handleExclusiveToggle = (category: string) => (chosen: string) => {
    sendFilterSelectionsToParent((prev: URLSearchParams) => {
      const currentSelections = filterParams.getAll(category)
      const isAlreadySelected = currentSelections.includes(chosen)
      prev.delete(category)
      if (!isAlreadySelected) {
        prev.append(category, chosen)
      }
      return prev
    })
  }

  const handleScheduledChange = (isScheduled: boolean) => {
    setShowScheduled(isScheduled)
    setSelectedDay(defaultDay)
    setSelectedTimeFrame(defaultTimeFrame)
    sendFilterSelectionsToParent(
      updateScheduledParam(new URLSearchParams(), isScheduled)
    )
  }

  const clearAllFilters = () => {
    setSelectedDay(defaultDay)
    setSelectedTimeFrame(defaultTimeFrame)
    setShowScheduled(true)
    sendFilterSelectionsToParent(new URLSearchParams())
  }

  const translateOptions = (
    category: string,
    options: Record<string, string>
  ): Record<string, string> =>
    Object.fromEntries(
      Object.entries(options).map(([code, desc]) => [
        code,
        t(`${category}.${code}`, { defaultValue: desc }),
      ])
    )

  const categories: CategoryFilterEntry[] = [
    {
      key: "type",
      title: t("filter_meeting_type"),
      options: translateOptions("types", facetOptions.types),
      selected: filterParams.getAll("type"),
      onToggle: handleExclusiveToggle("type"),
    },
    {
      key: "formats",
      title: t("filter_formats"),
      options: translateOptions("formats", facetOptions.formats),
      selected: filterParams.getAll("formats"),
      onToggle: handleToggle("formats"),
    },
    {
      key: "features",
      title: t("filter_features"),
      options: translateOptions("features", facetOptions.features),
      selected: filterParams.getAll("features"),
      onToggle: handleToggle("features"),
    },
    {
      key: "communities",
      title: t("filter_communities"),
      options: translateOptions("communities", facetOptions.communities),
      selected: filterParams.getAll("communities"),
      onToggle: handleToggle("communities"),
    },
    {
      key: "languages",
      title: t("filter_languages"),
      options: translateOptions("languages", facetOptions.languages),
      selected: filterParams.getAll("languages"),
      onToggle: handleToggle("languages"),
    },
  ]

  return {
    filterParams,
    facetOptions,
    facetsError,
    retryFacets,
    selectedDay,
    selectedTimeFrame,
    showScheduled,
    activeFilterCount,
    hasActiveFilters,
    categories,
    handleQueryChange,
    handleTimeChange,
    handleToggle,
    handleExclusiveToggle,
    handleScheduledChange,
    clearAllFilters,
  }
}

export type FilterControls = ReturnType<typeof useFilterControls>
