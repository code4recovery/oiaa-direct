import { BackLink } from "./parts"
import {
  ListFailed,
  MeetingLoading,
  NoResults,
  NotFoundBody,
  PageFailed,
} from "./states"
import type {
  LookDefinition,
  LookStates,
} from "./types"

const SHARED_STATES: LookStates = {
  BackLink,
  MeetingLoading,
  ListFailed,
  NoResults,
  NotFound: NotFoundBody,
  PageFailed,
}

/** The states a page draws in a look: the look's own where it brings them (Classic), the shared ones otherwise. */
export const statesOf = (look: LookDefinition): LookStates => ({ ...SHARED_STATES, ...look.states })
