import type { MilkKind } from '../types/dairy';
import type { Shift } from './masters';

export type { Shift };

/** One milk collection row as the API reports it (types only: the rows always come from the API). */
export interface CollectionEntry {
  id: string;
  stationId: string;
  plant: string;
  date: string;
  time: string;
  shift: Shift;
  farmerId: string;
  farmer: string;
  /** Name exactly as the server sends it (original case, empty when the server has no name). Used by the Excel exports. */
  farmerRaw?: string;
  centre: string;
  kind: MilkKind;
  litres: number;
  fat: number;
  snf: number;
  rate: number;
  amount: number;
  /** Fields the portal API returns that the SmartX tables also show. */
  sampleNo?: string;
  kg?: number;
  clr?: number;
  water?: number;
  village?: string;
  /** Station Id as the portal prints it (falls back to stationId) */
  stationCode?: string;
  branchId?: string;
  /** Centre / station name as the server sends it (original case). Used by the Excel exports. */
  centreRaw?: string;
}
