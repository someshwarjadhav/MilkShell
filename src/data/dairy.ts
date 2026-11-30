import type { MilkKind } from '../types/dairy';

/** Dashboard summary shape (types only: the numbers are built from the API in hooks/useDashboardData.ts). */
export interface Kpi {
  value: number;
  delta: number;
  spark: number[];
}

export interface Summary {
  litres: Kpi;
  fat: Kpi;
  snf: Kpi;
  farmers: Kpi;
  amount: Kpi;
  mixByKind: Record<MilkKind, number>;
}
