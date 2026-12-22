import type {
  Profile,
  ResumeMeta,
  SavedAnswer,
  Settings,
} from '../schemas/profile';
import type { FillStatus, ProfileKey } from './types';

export interface SerializedResume {
  bytes: number[];
  meta: ResumeMeta;
}

export interface SerializedFieldResult {
  fieldId: string;
  label: string;
  normalizedLabel: string;
  status: FillStatus;
  confidence: number;
  key: ProfileKey | null;
  reason: string;
  required: boolean;
  hasValidationError: boolean;
  groupLabel?: string;
  templateTitle?: string;
  trimmedToFit?: boolean;
}

export interface SerializedStepSummary {
  step: number;
  totalFields: number;
  filledCount: number;
  lowConfidenceCount: number;
  needsAttentionCount: number;
  skippedCount: number;
  results: SerializedFieldResult[];
}

export type ExtensionMessage =
  | { type: 'START_AUTOFILL' }
  | { type: 'STOP_AUTOFILL' }
  | { type: 'RESCAN_AUTOFILL' }
  | { type: 'GET_STATUS' }
  | { type: 'BG_START_TAB'; tabId: number }
  | { type: 'BG_STOP_TAB'; tabId: number }
  | { type: 'BG_GET_SESSION' }
  | { type: 'BG_GET_BUNDLE' }
  | { type: 'BG_SAVE_ANSWER'; questionPattern: string; answer: string }
  | { type: 'BG_UPDATE_STEP'; step: number; summary?: SerializedStepSummary }
  | { type: 'BG_OPEN_OPTIONS' };
