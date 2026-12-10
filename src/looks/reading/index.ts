import type { LookDefinition } from "@/looks/shared/types"

import {
  ReadingList,
  ReadingLoading,
  ReadingMeeting,
} from "./Reading"

export const reading: LookDefinition = {
  id: "reading",
  filters: "top",
  List: ReadingList,
  ListLoading: ReadingLoading,
  MeetingPage: ReadingMeeting,
}
