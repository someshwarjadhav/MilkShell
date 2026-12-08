export const cellText = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "yes true" : "no false";
  return String(v);
};

export const filterRows = <T,>(
  rows: T[],
  needle: string,
  pick: (row: T) => unknown[],
): T[] => {
  const n = needle.trim().toLowerCase();
  if (!n) return rows;
  return rows.filter((r) =>
    pick(r).map(cellText).join(" ").toLowerCase().includes(n),
  );
};
