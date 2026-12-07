
export type AverageMode = "simple" | "weighted" | "weightedKg";


export const PAYMENT_AVERAGE: Exclude<AverageMode, "weightedKg"> = "simple";


export const DASHBOARD_AVERAGE: AverageMode = "weighted";