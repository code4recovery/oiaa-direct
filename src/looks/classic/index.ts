import type { LookDefinition } from "@/looks/shared/types"

import {
  ClassicList,
  ClassicListLoading,
  ClassicMeeting,
} from "./Classic"
import { ClassicFilters } from "./ClassicFilters"
import { ClassicReturn } from "./ClassicReturn"
import {
  ClassicBack,
  ClassicListFailed,
  ClassicMeetingLoading,
  ClassicNoResults,
  ClassicNotConfigured,
  ClassicNotFound,
  ClassicPageFailed,
} from "./states"

/**
 * Classic: the meeting page OIAA had before this plugin (aa-intergroup.org/meetings/ on 2026-12-09), drawn on the
 * plugin's data, filters and pages. Always light. It draws its own filters and every state as the old page did.
 */
export const classic: LookDefinition = {
  id: "classic",
  alwaysLight: true,
  filters: "own",
  Filters: ClassicFilters,
  List: ClassicList,
  ListLoading: ClassicListLoading,
  MeetingPage: ClassicMeeting,
  states: {
    BackLink: ClassicBack,
    MeetingLoading: ClassicMeetingLoading,
    ListFailed: ClassicListFailed,
    NoResults: ClassicNoResults,
    NotFound: ClassicNotFound,
    PageFailed: ClassicPageFailed,
    NotConfigured: ClassicNotConfigured,
  },
  ReturnBox: ClassicReturn,
}
