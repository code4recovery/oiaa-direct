import { useTranslation } from "react-i18next"

import {
  Box,
  Text,
} from "@chakra-ui/react"

import { SearchInput } from "./SearchInput"
import { useSearchQuery } from "./useSearchQuery"

interface SearchFilterProps {
  initialValue?: string
  onQueryChange: (query: string) => void
  showMinCharWarning?: boolean
}

export function SearchFilter({
  initialValue = "",
  onQueryChange,
  showMinCharWarning = true,
}: SearchFilterProps) {
  const { searchQuery, setSearchQuery, showWarning } = useSearchQuery(
    initialValue,
    onQueryChange,
    showMinCharWarning
  )

  const { t } = useTranslation()

  return (
    <Box>
      <SearchInput
        value={searchQuery}
        onChange={setSearchQuery}
        isInvalid={showWarning}
      />
      {showWarning && (
        <Text fontSize="xs" color="red.500" mt={1}>
          {t("search_min_chars")}
        </Text>
      )}
    </Box>
  )
}
