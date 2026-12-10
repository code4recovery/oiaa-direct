import type { LookDefinition } from "@/looks/shared/types"

import {
  FullCardsList,
  FullCardsLoading,
  FullCardsMeeting,
} from "./FullCards"

export const fullCards: LookDefinition = {
  id: "full-cards",
  filters: "side",
  List: FullCardsList,
  ListLoading: FullCardsLoading,
  MeetingPage: FullCardsMeeting,
}
