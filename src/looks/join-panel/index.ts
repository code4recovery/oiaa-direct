import type { LookDefinition } from "@/looks/shared/types"

import {
  JoinPanelList,
  JoinPanelLoading,
  JoinPanelMeeting,
} from "./JoinPanel"

export const joinPanel: LookDefinition = {
  id: "join-panel",
  filters: "side",
  List: JoinPanelList,
  ListLoading: JoinPanelLoading,
  MeetingPage: JoinPanelMeeting,
}
