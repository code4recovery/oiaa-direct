import {
  FaCalendarCheck,
  FaCalendarPlus,
  FaChevronDown,
} from "react-icons/fa"
import { useTranslation } from "react-i18next"

import {
  PopoverBody,
  PopoverContent,
  PopoverRoot,
  PopoverTrigger,
} from "@/components/ui/popover"
import type { Meeting } from "@/meetingTypes"
import {
  downloadICS,
  generateCalendarUrls,
} from "@/utils/calendar"
import { isScheduledMeeting } from "@/utils/meetings-utils"
import {
  Button,
  Flex,
  HStack,
  Text,
} from "@chakra-ui/react"

export interface CalendarActionsProps {
  meeting: Meeting
  mode?: 'full' | 'compact' | 'icon-only'
  size?: 'xs' | 'sm' | 'md'
  layout?: 'horizontal' | 'vertical'
  forceMode?: 'full' | 'compact' | 'icon-only'
}

interface CalendarOptionProps {
  label: string
  isRecurring: boolean
  meeting: Meeting
  calendarUrls: ReturnType<typeof generateCalendarUrls>
  colorScheme: string
}

const CalendarOption: React.FC<CalendarOptionProps> = ({
  label,
  isRecurring,
  meeting,
  calendarUrls,
  colorScheme,
}) => {
  return (
    <Flex direction="column" gap={2}>
      <Text fontSize="xs" fontWeight="medium" color="gray.600" _dark={{ color: "gray.400" }}>
        {label}
      </Text>
      <HStack gap={2}>
        <Button
          size="xs"
          variant="ghost"
          colorScheme={colorScheme}
          onClick={() => { downloadICS(meeting, isRecurring); }}
          flex="1"
        >
          {isRecurring ? <FaCalendarCheck style={{ marginRight: '4px' }} /> : <FaCalendarPlus style={{ marginRight: '4px' }} />}
          .ics (mac)
        </Button>
        <Button
          size="xs"
          variant="ghost"
          colorScheme={colorScheme}
          flex="1"
          onClick={() => window.open(calendarUrls.google, '_blank')}
        >
          Google
        </Button>
        <Button
          size="xs"
          variant="ghost"
          colorScheme={colorScheme}
          flex="1"
          onClick={() => window.open(calendarUrls.outlook, '_blank')}
        >
          Outlook
        </Button>
      </HStack>
    </Flex>
  )
}

export const CalendarActions = ({
  meeting,
  mode = 'compact',
  size = 'sm',
  layout = 'horizontal',
  forceMode,
}: CalendarActionsProps) => {
  // No-op for unscheduled meetings
  if (!isScheduledMeeting(meeting)) {
    return null
  }
  
  const { t } = useTranslation()
  const displayMode = forceMode ?? mode

  const calendarUrls = generateCalendarUrls(meeting, false)
  const recurringUrls = generateCalendarUrls(meeting, true)

  const getButtonContent = (isMain = true) => {
    if (displayMode === 'icon-only') {
      return <FaCalendarPlus />
    }
    
    if (displayMode === 'compact') {
      return (
        <Flex align="center" gap={2}>
          <FaCalendarPlus />
          <Text>{isMain ? t("calendar") : t("add")}</Text>
        </Flex>
      )
    }

    return (
      <Flex align="center" gap={2}>
        <FaCalendarPlus />
        <Text>{isMain ? t("add_to_calendar") : t("add_event")}</Text>
      </Flex>
    )
  }

  const containerProps = {
    gap: layout === 'horizontal' ? 2 : 1,
    direction: layout === 'vertical' ? 'column' : 'row',
    align: 'stretch',
    w: layout === 'vertical' ? 'full' : 'auto',
  } as const

  if (displayMode === 'icon-only') {
    return (
      <PopoverRoot positioning={{ placement: "bottom-start" }}>
        <PopoverTrigger asChild>
          <Button
            size={size}
            variant="outline"
            colorScheme="green"
            title={t("add_to_calendar")}
          >
            <FaCalendarPlus />
          </Button>
        </PopoverTrigger>
        <PopoverContent>
          <PopoverBody>
            <Flex direction="column" gap={2}>
              <Text fontSize="sm" fontWeight="medium" mb={2}>
                {t("add_to_calendar")}
              </Text>

              <Button
                size="xs"
                variant="ghost"
                justifyContent="flex-start"
                onClick={() => {
                  downloadICS(meeting, false)
                }}
              >
                <FaCalendarPlus style={{ marginRight: '8px' }} />
                {t("single_event_ics")}
              </Button>

              <Button
                size="xs"
                variant="ghost"
                justifyContent="flex-start"
                onClick={() => {
                  downloadICS(meeting, true)
                }}
              >
                <FaCalendarCheck style={{ marginRight: '8px' }} />
                {t("recurring_series_ics")}
              </Button>

              <Text fontSize="xs" color="gray.500" mt={2} mb={1}>
                {t("quick_add")}
              </Text>

              <Button
                as="a"
                size="xs"
                variant="ghost"
                justifyContent="flex-start"
                colorScheme="blue"
                onClick={() => window.open(calendarUrls.google, '_blank')}
              >
                {t("google_calendar")}
              </Button>

              <Button
                as="a"
                size="xs"
                variant="ghost"
                justifyContent="flex-start"
                colorScheme="blue"
                onClick={() => window.open(calendarUrls.outlook, '_blank')}
              >
                Outlook
              </Button>
            </Flex>
          </PopoverBody>
        </PopoverContent>
      </PopoverRoot>
    )
  }

  return (
    <Flex {...containerProps}>
      <PopoverRoot positioning={{ placement: "bottom-start" }}>
        <PopoverTrigger asChild>
          <Button
            size={size}
            variant="outline"
            colorScheme="green"
          >
            <Flex align="center" gap={2}>
              {getButtonContent()}
              <FaChevronDown />
            </Flex>
          </Button>
        </PopoverTrigger>
        <PopoverContent>
          <PopoverBody>
            <Flex direction="column" gap={3}>
              <Text fontSize="sm" fontWeight="medium">
                {t("add_to_calendar")}
              </Text>

              <CalendarOption
                label={t("single_event")}
                isRecurring={false}
                meeting={meeting}
                calendarUrls={calendarUrls}
                colorScheme="blue"
              />

              <CalendarOption
                label={t("recurring_series")}
                isRecurring={true}
                meeting={meeting}
                calendarUrls={recurringUrls}
                colorScheme="purple"
              />

              <Text fontSize="xs" color="gray.500" _dark={{ color: "gray.400" }}>
                {t("calendar_events_note")}
              </Text>
            </Flex>
          </PopoverBody>
        </PopoverContent>
      </PopoverRoot>
    </Flex>
  )
}

export default CalendarActions