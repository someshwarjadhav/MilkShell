export interface FarmerRecord {
  vlcId: string;
  farmerId: number;
  name: string;
  bankHolder: string;
  address: string;
  mobile: string;
  bankName: string;
  ifsc: string;
  accountNo: string;
  aadhaar: string;
  active: boolean;
  /** Verified by the dairy (the portal's Verify / Unverify button). Missing = not verified. */
  verified?: boolean;
  /** farmercow column: cow / buff (only used for the Excel export) */
  cow?: string;
}

export const farmerKey = (f: Pick<FarmerRecord, 'vlcId' | 'farmerId'>): string => `${f.vlcId}:${f.farmerId}`;

export function nextFarmerCode(farmers: FarmerRecord[], vlcId: string): number {
  return farmers.reduce((max, f) => (f.vlcId === vlcId && f.farmerId > max ? f.farmerId : max), 0) + 1;
}
