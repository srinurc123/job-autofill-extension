import type { FieldDescriptor } from './types';

/**
 * TODO (v2): Add adapters for custom dropdowns (React-Select, MUI Select, Ant Design Select, Headless UI).
 * In v1, custom controls (role="combobox", role="listbox", role="radiogroup") are detected by scanner.ts
 * and reported as "unsupported" so the user is prompted to select them manually.
 */
export interface CustomControlAdapter {
  name: string;
  canHandle(element: HTMLElement): boolean;
  fill(descriptor: FieldDescriptor, value: string): Promise<boolean>;
}

export const CUSTOM_CONTROL_ADAPTERS: CustomControlAdapter[] = [];
