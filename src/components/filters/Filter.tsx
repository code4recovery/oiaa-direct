import {
  FaChevronDown,
  FaChevronUp,
  FaFilter,
  FaTimesCircle,
} from "react-icons/fa"
import { useTranslation } from "react-i18next"
import type { SetURLSearchParams } from "react-router"

import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  Text,
  useDisclosure,
  VStack,
} from "@chakra-ui/react"

import { renderFilterGroups } from "./filterGroup"
import { ScheduledFilter } from "./ScheduledFilter"
import { SearchFilter } from "./SearchFilter"
import { useFilterControls } from "./useFilterControls"

interface FilterProps {
  filterParams: URLSearchParams
  sendFilterSelectionsToParent: ReturnType<() => SetURLSearchParams>
  variant: "mobile" | "desktop"
  showSearch?: boolean
  showTimeFilter?: boolean
  showClearButton?: boolean
}

interface FacetsErrorBoxProps {
  onRetry: () => void
}

function FacetsErrorBox({ onRetry }: FacetsErrorBoxProps) {
  const { t } = useTranslation()
  return (
    <Box
      p={3}
      borderRadius="md"
      bg="orange.50"
      color="orange.800"
      _dark={{ bg: "orange.900", color: "orange.100" }}
    >
      <Text fontSize="sm">
        {t("filters_unavailable")}
      </Text>
      <Button
        mt={3}
        size="sm"
        variant="outline"
        colorPalette="orange"
        onClick={onRetry}
      >
        {t("retry")}
      </Button>
    </Box>
  )
}

export function Filter({
  filterParams,
  sendFilterSelectionsToParent,
  variant,
  showSearch = true,
  showTimeFilter = true,
  showClearButton = true,
}: FilterProps) {
  const { t } = useTranslation()
  const isMobile = variant === "mobile"

  const {
    facetOptions,
    facetsError,
    retryFacets,
    selectedDay,
    selectedTimeFrame,
    showScheduled,
    activeFilterCount,
    hasActiveFilters,
    handleQueryChange,
    handleTimeChange,
    handleToggle,
    handleExclusiveToggle,
    handleScheduledChange,
    clearAllFilters,
  } = useFilterControls(filterParams, sendFilterSelectionsToParent)

  const { open: filtersOpen, onToggle: onFiltersToggle } = useDisclosure({
    defaultOpen: false,
  })

  const timeDisclosure = useDisclosure({ defaultOpen: false })
  const typeDisclosure = useDisclosure({ defaultOpen: false })
  const formatsDisclosure = useDisclosure({ defaultOpen: false })
  const featuresDisclosure = useDisclosure({ defaultOpen: false })
  const communitiesDisclosure = useDisclosure({ defaultOpen: false })
  const languagesDisclosure = useDisclosure({ defaultOpen: false })

  const disclosureStates = {
    time: timeDisclosure,
    type: typeDisclosure,
    formats: formatsDisclosure,
    features: featuresDisclosure,
    communities: communitiesDisclosure,
    languages: languagesDisclosure,
  }

  return (
    <Box p={isMobile ? 0 : 4} borderRadius="lg">
      <VStack gap={4} align="stretch">
        {showSearch && (
          <SearchFilter
            initialValue={filterParams.get("nameQuery") ?? ""}
            onQueryChange={handleQueryChange}
          />
        )}

        {!isMobile && (
          <ScheduledFilter
            showScheduled={showScheduled}
            onChange={handleScheduledChange}
          />
        )}

        {showClearButton && hasActiveFilters && (
          <Button
            size="sm"
            variant="ghost"
            colorPalette="gray"
            onClick={clearAllFilters}
            color="gray.600"
            _dark={{
              color: "gray.200",
              _hover: { bg: "whiteAlpha.200" },
            }}
          >
            <Flex align="center" gap={2}>
              <FaTimesCircle />
              <Text>{t("clear_filters")}</Text>
            </Flex>
          </Button>
        )}

        {isMobile ? (
          <>
            <Button
              onClick={onFiltersToggle}
              variant="outline"
              size="sm"
              borderRadius="md"
              w="full"
              justifyContent="flex-start"
            >
              <Flex align="center" gap={2}>
                <FaFilter />
                <Text>{t("filters")}</Text>
                <Badge colorPalette="blue" variant="solid" borderRadius="full">
                  {activeFilterCount}
                </Badge>
                {filtersOpen ? <FaChevronUp /> : <FaChevronDown />}
              </Flex>
            </Button>
            {filtersOpen && (
              <VStack gap={4} align="stretch">
                <ScheduledFilter
                  showScheduled={showScheduled}
                  onChange={handleScheduledChange}
                />
                {facetsError ? (
                  <FacetsErrorBox onRetry={retryFacets} />
                ) : (
                  renderFilterGroups({
                    filterParams,
                    selectedDay,
                    selectedTimeFrame,
                    handleTimeChange,
                    handleToggle,
                    handleExclusiveToggle,
                    showTimeFilter: showTimeFilter && showScheduled,
                    isMobile,
                    disclosureStates,
                    facetOptions,
                  })
                )}
              </VStack>
            )}
          </>
        ) : (
          <>
            <Heading size="md" color="inherit">
              {t("filters")}
            </Heading>
            {facetsError ? (
              <FacetsErrorBox onRetry={retryFacets} />
            ) : (
              renderFilterGroups({
                filterParams,
                selectedDay,
                selectedTimeFrame,
                handleTimeChange,
                handleToggle,
                handleExclusiveToggle,
                showTimeFilter: showTimeFilter && showScheduled,
                isMobile,
                facetOptions,
              })
            )}
          </>
        )}
      </VStack>
    </Box>
  )
}
