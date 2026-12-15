import type { ComponentType } from "react"

import type { FilterControls } from "@/components/filters/useFilterControls"
import type { LookId } from "@/looks/looks"
import type {
  Meeting,
  RelatedGroupInfo,
} from "@/meetingTypes"
import type { RecentJoin } from "@/utils/recent-joins"

export interface LookListProps {
  /** Every meeting of the answer, in the list's order */
  meetings: Meeting[]
  /** How many of them are drawn so far (25 more each time the visitor scrolls to the end) */
  visibleCount: number
}

export interface LookMeetingProps {
  meeting: Meeting
  group: RelatedGroupInfo
}

export interface LookFiltersProps {
  controls: FilterControls
  /** Below 768px: the filters stand above the list */
  phone: boolean
}

/** "Return to a meeting", at the top of the list page after a Join press */
export interface ReturnBoxProps {
  /** Newest first, one to three */
  joins: RecentJoin[]
  /** "Clear this list" */
  onClear: () => void
}

export interface RetryProps {
  onRetry: () => void
  /** The new answer is on its way */
  busy?: boolean
}

/** The states of the pages. shared/states.tsx draws them for every look that does not bring its own. */
export interface LookStates {
  /** "Back to Meetings" above a meeting's page and above "Page not found" */
  BackLink: ComponentType
  /** A meeting's page while it loads */
  MeetingLoading: ComponentType
  /** The list: the meeting service did not answer */
  ListFailed: ComponentType<RetryProps>
  /** The list: no meetings found; Clear Filters while a filter is set */
  NoResults: ComponentType<{ onClear?: () => void }>
  /** "Meeting not found" or "Page not found" */
  NotFound: ComponentType<{ what: "meeting" | "page" }>
  /** Any page whose answer failed, or that failed while it was drawn */
  PageFailed: ComponentType<RetryProps>
  /** The plugin has no API URL (components/NotConfigured.tsx draws the plugin's own message otherwise) */
  NotConfigured?: ComponentType
}

interface LookParts {
  /** The value of the WordPress setting "Look" that picks it, and the page's data-look */
  id: LookId
  /** Light whatever "Color Mode" and the visitor's device say, and the page around the plugin too */
  alwaysLight?: boolean
  /** The meetings of the list */
  List: ComponentType<LookListProps>
  /** The list while the meetings load: placeholders in the look's own shape */
  ListLoading: ComponentType
  /** A meeting's own page */
  MeetingPage: ComponentType<LookMeetingProps>
  /** The states the look draws its own way; the others are the shared ones */
  states?: Partial<LookStates>
  /** "Return to a meeting" drawn the look's own way (Classic); the shared box (ReturnToMeeting.tsx) otherwise */
  ReturnBox?: ComponentType<ReturnBoxProps>
}

/**
 * One look of the meeting pages. Everything a look draws is in its own folder (src/looks/<its id>/):
 * its components and its stylesheet. What all looks share is in src/looks/shared/.
 */
export type LookDefinition = LookParts &
  (
    | {
        /** Where the filters sit from 768px: a column on the right, or a bar on top. Phones have their own form */
        filters: "side" | "top"
      }
    | {
        /** The look draws its filters itself, at every width */
        filters: "own"
        Filters: ComponentType<LookFiltersProps>
      }
  )

/** What the list's loader gives: the meetings, or that the meeting service did not answer. */
export interface MeetingsListResult {
  meetings: Meeting[]
  loadFailed: boolean
}

/** What a meeting page's loader gives: the meeting and its group, or that the meeting service does not know it. */
export type MeetingPageResult =
  | { found: true; meeting: Meeting; group: RelatedGroupInfo }
  | { found: false }
