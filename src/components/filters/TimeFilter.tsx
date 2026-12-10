import { useTranslation } from "react-i18next"

import {
  DAY_KEYS,
  hourlyOptions,
  TIME_FRAME_KEYS,
} from "@/utils/filter-utils"

import {
  Box,
  Text,
  VStack,
} from "@chakra-ui/react"

export type TimeFilterVariant = "mobile" | "desktop"

export interface TimeFilterProps {
  selectedDay: string
  selectedTimeFrame: string
  onDayChange: (day: string) => void
  onTimeFrameChange: (timeFrame: string) => void
  variant: TimeFilterVariant
  showLabels?: boolean
}

// Styled select with Chakra-compatible theming
const selectStyles = {
  width: "100%",
  padding: "8px 12px",
  borderWidth: "1px",
  borderStyle: "solid",
  borderRadius: "6px",
  fontSize: "14px",
  cursor: "pointer",
} as const

const SelectField = ({
  label,
  value,
  onChange,
  options,
  showLabel = true,
  includeHourlyOptions = true,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  showLabel?: boolean
  includeHourlyOptions?: boolean
}) => {
  return (
    <Box>
      {showLabel && (
        <Text fontSize="sm" fontWeight="medium" mb={2} color="inherit">
          {label}:
        </Text>
      )}
      <Box
        borderWidth="1px"
        borderColor="gray.200"
        borderRadius="md"
        bg="white"
        _dark={{
          bg: "gray.800",
          borderColor: "gray.600",
        }}
      >
        <select
          value={value}
          onChange={(e) => { onChange(e.target.value) }}
          style={{
            ...selectStyles,
            border: "none",
            background: "transparent",
            color: "inherit",
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
          {includeHourlyOptions && (
            <>
              <option disabled>──────────</option>
              {hourlyOptions().map(({ value: optionValue, label: optionLabel }) => (
                <option value={optionValue} key={optionValue}>
                  {optionLabel}
                </option>
              ))}
            </>
          )}
        </select>
      </Box>
    </Box>
  )
}


export function TimeFilter({
  selectedDay,
  selectedTimeFrame,
  onDayChange,
  onTimeFrameChange,
  variant,
  showLabels = true,
}: TimeFilterProps) {
  const { t } = useTranslation()
  const gap = variant === "mobile" ? 3 : 4

  const dayOptions = DAY_KEYS.map(({ value, key }) => ({ value, label: t(key) }))
  const timeFrameOptions = TIME_FRAME_KEYS.map(({ value, key }) => ({ value, label: t(key) }))

  return (
    <VStack gap={gap} align="stretch">
      <SelectField
        label={t("day")}
        value={selectedDay}
        onChange={onDayChange}
        options={dayOptions}
        showLabel={showLabels}
        includeHourlyOptions={false}
      />
      <SelectField
        label={t("time")}
        value={selectedTimeFrame}
        onChange={onTimeFrameChange}
        options={timeFrameOptions}
        showLabel={showLabels}
      />
    </VStack>
  )
}
