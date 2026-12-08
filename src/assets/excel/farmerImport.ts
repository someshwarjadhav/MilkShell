import type { FarmerRecord } from '../../data/farmerMaster';
import { excelFileName } from './fileName';
import { findCentre } from '../../data/masters';

export const SAMPLE_HEADERS = [
  'Vlccid',
  'Farmer Code',
  'Farmer Name',
  'Farmer Name As Per Bank',
  'Farmer Address',
  'Mobile Number',
  'Bank Name',
  'Bank IFSC',
  'Bank Account No',
  'Aadhaar No',
  'Active',
] as const;

export interface ParseResult {
  records: FarmerRecord[];
  invalid: number;
  /** why rows were skipped ("Row 3: ..."), at most the first few */
  reasons: string[];
}

/** a cell as plain text: numbers are written out in full (no 8.3E+10, no .0), spaces / line breaks are trimmed */
const cellText = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? (Number.isInteger(v) ? v.toFixed(0) : String(v)) : '';
  return String(v).replace(/[\r\n\t]+/g, ' ').trim();
};
const digitsOnly = (v: string): string => v.replace(/\D/g, '');

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const ALIASES: Record<string, string[]> = {
  vlcId: ['vlccid', 'vlcid', 'centerid', 'centreid', 'centercode', 'villageid'],
  farmerId: ['farmercode', 'farmerid'],
  name: ['farmername', 'name'],
  bankHolder: ['farmernameasperbank', 'bankholder', 'accountholder', 'nameinbank'],
  address: ['farmeraddress', 'address'],
  mobile: ['mobilenumber', 'mobileno', 'mobile', 'farmercontact'],
  bankName: ['bankname', 'farmerbank'],
  ifsc: ['bankifsc', 'ifsc', 'bankifsccode'],
  accountNo: ['bankaccountno', 'accountno', 'accountnumber', 'farmerbankac'],
  aadhaar: ['aadhaarno', 'aadharno', 'aadhaar', 'aadhar', 'farmeraadhaar'],
  active: ['active', 'status', 'farmerstatus'],
  cow: ['farmercow', 'cow', 'milktype', 'cowbuff'],
};

function pick(row: Record<string, unknown>, field: string): string {
  const wanted = ALIASES[field] ?? [];
  for (const key of Object.keys(row)) {
    if (wanted.includes(norm(key))) return cellText(row[key]);
  }
  return '';
}

const isActive = (v: string): boolean => !['inactive', 'no', 'n', '0', 'false'].includes(v.toLowerCase());

export async function parseFarmerSheet(file: File, validCentreIds?: string[]): Promise<ParseResult> {
  const XLSX = await import('xlsx');
  const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  // first sheet that really has rows (an exported file can start with an empty sheet)
  const sheet = book.SheetNames.map((n) => book.Sheets[n]).find((sh) => sh && XLSX.utils.sheet_to_json(sh, { defval: '' }).length > 0);
  if (!sheet) return { records: [], invalid: 0, reasons: ['The file has no rows.'] };

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: true });
  const records: FarmerRecord[] = [];
  const reasons: string[] = [];
  const seen = new Set<string>();
  let invalid = 0;
  const skip = (line: number, why: string): void => {
    invalid += 1;
    if (reasons.length < 5) reasons.push(`Row ${line}: ${why}`);
  };

  rows.forEach((row, i) => {
    const line = i + 2;
    if (!Object.values(row).some((v) => cellText(v) !== '')) { invalid += 0; return; }
    const vlcId = digitsOnly(pick(row, 'vlcId')).padStart(7, '0');
    const farmerId = Number(pick(row, 'farmerId'));
    const name = pick(row, 'name').replace(/\s+/g, ' ').toUpperCase();
    if (!(validCentreIds ? validCentreIds.includes(vlcId) : findCentre(vlcId))) return skip(line, `village id ${vlcId} does not belong to your centres`);
    if (!Number.isInteger(farmerId) || farmerId < 1) return skip(line, 'farmer id is missing or not a number');
    if (!name) return skip(line, 'farmer name is missing');
    const key = `${vlcId}:${farmerId}`;
    if (seen.has(key)) return skip(line, `farmer id ${farmerId} is repeated`);
    seen.add(key);

    const activeText = pick(row, 'active');
    // blank / 0 placeholders from other software are not real values: they must not reach the server as "0"
    const aadhaar = digitsOnly(pick(row, 'aadhaar'));
    const mobile = digitsOnly(pick(row, 'mobile')).slice(-10);
    records.push({
      vlcId,
      farmerId,
      name,
      bankHolder: pick(row, 'bankHolder').toUpperCase() || name,
      address: pick(row, 'address'),
      mobile: /^[6-9]\d{9}$/.test(mobile) ? mobile : '',
      bankName: pick(row, 'bankName'),
      ifsc: pick(row, 'ifsc').replace(/\s+/g, '').toUpperCase(),
      accountNo: digitsOnly(pick(row, 'accountNo')),
      aadhaar: /^\d{12}$/.test(aadhaar) ? aadhaar : '',
      active: activeText === '' ? true : isActive(activeText),
      cow: pick(row, 'cow').toLowerCase(),
    });
  });

  return { records, invalid, reasons };
}

/**
 * Sample file = the FarmerAccount.xlsx layout: the same 12 columns and the same dummy rows
 * (farmerid ... farmeraadhaar, farmercow), so the sheet can be filled in and imported back as it is.
 */
export const SAMPLE_COLUMNS = [
  'farmerid', 'farmername', 'nameinbank', 'farmeraddress', 'farmercontact', 'farmerbank',
  'bankifsccode', 'farmerbankac', 'farmerstatus', 'villageid', 'farmeraadhaar', 'farmercow',
] as const;

const SAMPLE_ROWS: Array<Array<string | number>> = [
  [498, 'Ravi', 'ABC XYZ', 'sangli', 9370950000, 'state bank of india sangli', 'idbi00s059', 122110400008311, 1, 7010101, '', 'cow'],
  [499, 'Raj', 'ABC XYZ', 'sangli', 9370950000, 'state bank of india sangli', 'idbi00s059', 122110400008312, 1, 7010101, '', 'buff'],
];

export async function downloadFarmerSample(): Promise<void> {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.aoa_to_sheet([[...SAMPLE_COLUMNS], ...SAMPLE_ROWS]);
  ws['!cols'] = [10, 20, 20, 20, 16, 28, 16, 20, 14, 14, 16, 12].map((wch) => ({ wch }));
  SAMPLE_ROWS.forEach((row, r) => row.forEach((v, c) => {
    if (typeof v !== 'number') return;
    const cell = ws[XLSX.utils.encode_cell({ r: r + 1, c })];
    if (cell) cell.z = '0';
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[]]), 'Sheet2');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[]]), 'Sheet3');
  XLSX.writeFile(wb, excelFileName('FarmerAccount_Sample'), { compression: true });
}
