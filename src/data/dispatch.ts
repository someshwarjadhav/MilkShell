/** Types and small helpers of the Tanker Dispatch and Milk Purchase Party forms. */
export type DispatchType = 1 | 2;

/** EntryType sent to AddTankerDispatch: D = Dispatch (sent from the dairy), A = Acknowledgement (received at the plant). */
export type EntryType = "D" | "A";
export const ENTRY_LABEL: Record<EntryType, string> = {
  D: "Dispatch",
  A: "Acknowledgement",
};

/** The API wants a number for DispatchType: 1 = Can, 2 = Tanker. */
export const DISPATCH_TYPES: Array<{ value: DispatchType; label: string }> = [
  { value: 1, label: "Can" },
  { value: 2, label: "Tanker" },
];

export const TANKER_CAPACITY = 10000;

export interface Party {
  id: string;
  name: string;
  mobile: string;
  email: string;
  address: string;
}

export interface DispatchRow {
  key: string;
  /** D = Dispatch, A = Acknowledgement */
  entry: EntryType;
  /** raw values, used to replace an older record of the same party / date / shift / milk */
  partyId: string;
  date: string;
  shift: string;
  milk: string;
  type: string;
  party: string;
  cans: string;
  liter: string;
  fat: string;
  snf: string;
  clr: string;
  rate: string;
  amount: string;
}

export const MOBILE_RE = /^[6-9]\d{9}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** CLR from Fat and SNF (SNF = CLR/4 + 0.21 x Fat + 0.36). Never negative. */
export const calcClr = (fat: number, snf: number): number => {
  if (!(snf > 0)) return 0;
  const clr = (snf - 0.21 * fat - 0.36) * 4;
  return clr > 0 ? Math.round(clr * 100) / 100 : 0;
};
