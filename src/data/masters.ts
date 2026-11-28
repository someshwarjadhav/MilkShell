import type { MilkKind } from '../types/dairy';

export type Shift = 'Morning' | 'Evening';

export interface Option<T extends string = string> {
  value: T;
  label: string;
}

/** Fixed choices of the filters (not data: the centres / plants / farmers always come from the API). */
export const KIND_OPTIONS: Option<MilkKind>[] = [
  { value: 'cow', label: 'Cow' },
  { value: 'buffalo', label: 'Buffalo' },
  { value: 'mix', label: 'Mix' },
];

export const SHIFT_OPTIONS: Option<Shift>[] = [
  { value: 'Morning', label: 'Morning' },
  { value: 'Evening', label: 'Evening' },
];
