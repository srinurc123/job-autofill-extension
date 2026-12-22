import type { FieldDescriptor, ProfileKey } from '../types';

export interface FieldOverride {
  key: ProfileKey;
  confidence: number;
  reason: string;
}

export interface SiteAdapter {
  id: string;
  displayName: string;
  matches(url: URL, doc: Document): boolean;
  preScan?(doc: Document): void;
  overrideField?(field: FieldDescriptor): FieldOverride | null;
  customFill?(field: FieldDescriptor, value: string): Promise<boolean>;
  getNextButton?(doc: Document): HTMLElement | null;
  /** Detection ONLY so the engine never clicks submit-like buttons. */
  getSubmitButton?(doc: Document): HTMLElement | null;
}
