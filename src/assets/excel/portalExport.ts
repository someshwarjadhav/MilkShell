import { toCsv } from '../../lib/csv';
import { excelFileName } from './fileName';
import { loadXlsx, oneExcelAtATime } from './exporters';
import { brandImgHtml, getBrandLogo, isCenteredBrand, printWhenImagesReady } from '../../lib/brandLogo';

export interface ExportCol<T = unknown> {
  header: string;
  value: (row: T) => string | number;
}

const htmlEsc = (value: string | number) => String(value).replace(/[&<>"']/g, (char) => {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return entities[char] ?? char;
});

function download(name: string, mime: string, content: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportCSV<T>(name: string, cols: ExportCol<T>[], rows: T[], options: { idsAsText?: boolean } = {}) {
  // a real CSV (see lib/csv.ts): Excel opens it without the "file format and extension don't match" warning
  download(`${name}.csv`, 'text/csv;charset=utf-8', toCsv(cols.map((c) => c.header), rows.map((r) => cols.map((c) => cellFor(c.header, c.value(r), options.idsAsText)))));
}


const TEXT_HEAD = /\b(account|a\/c|acc|ifsc|mobile|phone|contact|aadhaar|aadhar|pan)\b/i;
const cellFor = (head: string, v: string | number, idsAsText = false): string | number =>
  idsAsText && TEXT_HEAD.test(head) ? String(v ?? '').trim() : cellValue(v);

const cellValue = (v: string | number): string | number => {
  if (typeof v === 'number') return v;
  const t = v.trim();
  if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(t)) return Number(t);
  return v;
};


/**
 * Total row for a plain list: columns are picked by their heading.
 *   Sum               Qty / Liter / Kg / Amount / Incentive / Deduction / Payable ... (any other money or quantity column)
 *   Weighted average  Fat / Snf / Clr / Water (weighted by the Liter / Qty column)
 *   Amount / Qty      Rate
 *   No total          ids, codes, mobile, account no, IFSC, dates, shift ... and any column that is not all numbers
 * Returns undefined when nothing can be totalled (then no Total row is written).
 */
const SKIP_TOTAL = /\b(id|code|sr|sno|s\.no|no|number|mobile|phone|contact|account|acc|ifsc|pin|aadhaar|aadhar|rank|priority|year|month|days?|date|time|shift|sample|branch|reg|temp|temperature|reading|ph|density)\b/i;
const AVG_TOTAL = /^(avg\.?\s*|average\s*)?(fat|snf|clr|water|degree)\b/i;
const RATE_TOTAL = /\b(rate|price)\b/i;
const QTY_HEAD = /^(total\s*)?(qty|quantity|liters?|litres?|ltr)\b/i;
const AMOUNT_HEAD = /^(total\s*)?amount$/i;

function autoTotals(head: string[], body: Array<Array<string | number>>, avgMode: 'simple' | 'weighted' = 'weighted'): Array<string | number> | undefined {
  if (body.length === 0) return undefined;
  const numeric = head.map((_, i) => body.every((r) => r[i] === '' || r[i] === undefined || typeof r[i] === 'number') && body.some((r) => typeof r[i] === 'number'));
  const col = (i: number): number[] => body.map((r) => Number(r[i]) || 0);
  const sum = (i: number): number => col(i).reduce((a, b) => a + b, 0);
  const round = (n: number): number => Math.round(n * 100) / 100;
  const qty = head.findIndex((h, i) => numeric[i] && QTY_HEAD.test(h.trim()));
  const amount = head.findIndex((h, i) => numeric[i] && AMOUNT_HEAD.test(h.trim()));
  let any = false;
  const out: Array<string | number> = head.map((h, i) => {
    const t = h.trim();
    if (!numeric[i] || SKIP_TOTAL.test(t)) return '';
    if (avgMode === 'simple' && (AVG_TOTAL.test(t) || RATE_TOTAL.test(t))) {
      // plain average of the column (same as the old portal)
      any = true;
      return round(sum(i) / body.length);
    }
    if (AVG_TOTAL.test(t)) {
      const w = qty >= 0 ? sum(qty) : 0;
      if (qty < 0 || i === qty) return '';
      any = true;
      const v = col(i);
      const wt = col(qty);
      return w ? round(v.reduce((a, x, j) => a + x * (wt[j] ?? 0), 0) / w) : 0;
    }
    if (RATE_TOTAL.test(t)) {
      if (qty < 0 || amount < 0) return '';
      any = true;
      const d = sum(qty);
      return d ? round(sum(amount) / d) : 0;
    }
    any = true;
    return round(sum(i));
  });
  if (!any) return undefined;
  const label = out.findIndex((v) => v === '');
  out[label >= 0 ? label : 0] = 'Total';
  return out;
}

export interface ExcelOptions {
  /** false = no Total row (lists where a total makes no sense, e.g. calibration readings) */
  total?: boolean;
  /** how Avg Fat / Snf / Rate in the Total row are calculated: 'weighted' (default, by Qty) or 'simple' (plain average) */
  avgMode?: 'simple' | 'weighted';
  /** true = Account No / IFSC / Mobile ... columns are written as text (full number shown in Excel). Default: off. */
  idsAsText?: boolean;
}

export function exportExcel<T>(name: string, cols: ExportCol<T>[], rows: T[], options: ExcelOptions = {}): Promise<void> {
  return oneExcelAtATime(async () => {
  const XLSX = await loadXlsx();
  const head = cols.map((c) => c.header);
  const body = rows.map((r) => cols.map((c) => cellFor(c.header, c.value(r), options.idsAsText)));
  // header row + data rows + one bold Total row (no title / generated / footer lines)
  const totals = options.total === false ? undefined : autoTotals(head, body, options.avgMode);
  const aoa: Array<Array<string | number>> = [head, ...body, ...(totals ? [totals] : [])];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  if (totals) {
    // bold Total row (needs xlsx-js-style; without it the row is simply not bold)
    totals.forEach((_, ci) => {
      const addr = XLSX.utils.encode_cell({ r: aoa.length - 1, c: ci });
      const cell = ws[addr] ?? (ws[addr] = { t: 's', v: '' });
      (cell as unknown as { s?: unknown }).s = { font: { bold: true } };
    });
  }
  // every column as wide as its longest value / heading, so names and amounts are never cut off
  const textOf = (v: string | number | undefined): string => (typeof v === 'number' ? v.toLocaleString('en-IN', { maximumFractionDigits: 4 }) : String(v ?? ''));
  ws['!cols'] = head.map((h, i) => {
    let longest = String(h).length + 3;
    for (const r of totals ? [...body, totals] : body) longest = Math.max(longest, textOf(r[i]).length);
    return { wch: Math.min(70, Math.max(9, longest + 2)) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31).replace(/[\\/?*[\]:]/g, ' ') || 'Report');
  XLSX.writeFile(wb, excelFileName(name), { compression: true });
  });
}


export interface PdfOptions {
 
  subtitle?: string;

  meta?: Array<[string, string]>;
 
  summary?: Array<{ label: string; value: string; tone?: 'ok' | 'warn' | 'danger' }>;

  groups?: Array<{ label: string; span: number }>;
 
  totals?: Array<{ text: string | number; span?: number; align?: 'left' | 'right' | 'center' }>;

  landscape?: boolean;
  
  note?: string;
}

const isNumberText = (v: string | number) => typeof v === 'number' || /^-?[\d,]+(\.\d+)?$/.test(String(v).trim());
const cell = (v: string | number) => htmlEsc(v).replace(/\n/g, '<br>');

function pdfBody<T>(title: string, cols: ExportCol<T>[], rows: T[], o: PdfOptions) {
  const values = rows.map((row) => cols.map((c) => c.value(row)));

  const numeric = cols.map((_, i) => values.length > 0 && values.every((r) => String(r[i]).trim() === '' || isNumberText(r[i])));
  const grouped = !!o.groups?.some((g) => g.label);

  let head = '';
  if (grouped) {
    let at = 0;
    let top = '';
    let bottom = '';
    for (const g of o.groups!) {
      if (!g.label) {
        for (let k = 0; k < g.span; k++) top += `<th rowspan="2" class="${numeric[at + k] ? 'r' : ''}">${htmlEsc(cols[at + k].header)}</th>`;
      } else {
        top += `<th colspan="${g.span}" class="grp">${htmlEsc(g.label)}</th>`;
        for (let k = 0; k < g.span; k++) bottom += `<th class="${numeric[at + k] ? 'r' : ''}">${htmlEsc(cols[at + k].header)}</th>`;
      }
      at += g.span;
    }
    head = `<tr>${top}</tr><tr class="sub">${bottom}</tr>`;
  } else {
    head = `<tr>${cols.map((c, i) => `<th class="${numeric[i] ? 'r' : ''}">${htmlEsc(c.header)}</th>`).join('')}</tr>`;
  }

  const body = values.map((r) => `<tr>${r.map((v, i) => `<td class="${numeric[i] ? 'r' : ''}">${cell(v)}</td>`).join('')}</tr>`).join('');
  const foot = o.totals
    ? `<tr class="total">${o.totals.map((t) => `<td colspan="${t.span ?? 1}" class="${t.align === 'right' || (t.align === undefined && isNumberText(t.text)) ? 'r' : t.align === 'center' ? 'c' : ''}">${cell(t.text)}</td>`).join('')}</tr>`
    : '';
  const empty = `<tr><td colspan="${cols.length}" class="empty">No records in this report.</td></tr>`;

  const chips = (o.meta ?? []).filter(([, v]) => v).map(([k, v]) => `<span class="chip"><b>${htmlEsc(k)}</b>${htmlEsc(v)}</span>`).join('');
  const cards = (o.summary ?? []).map((s) => `<div class="card ${s.tone ?? ''}"><p>${htmlEsc(s.label)}</p><strong>${htmlEsc(s.value)}</strong></div>`).join('');
  const generated = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const brand = getBrandLogo();

  return `
    <header class="top${isCenteredBrand() ? ' center' : ''}">
      ${brand ? `<div class="logo own">${brandImgHtml(brand, 64, 200)}</div>` : `<div class="logo-sp"></div>`}
      <div class="ttl">
        <p class="eyebrow">${brand ? htmlEsc(brand.name.toUpperCase()) : 'SMARTX · DAIRY PORTAL'}</p>
        <h1>${htmlEsc(title)}</h1>
        ${o.subtitle ? `<p class="sub">${htmlEsc(o.subtitle)}</p>` : ''}
      </div>
      <div class="stamp"><span>Generated</span><b>${htmlEsc(generated)}</b><span>${rows.length} record${rows.length === 1 ? '' : 's'}</span></div>
    </header>
    ${chips ? `<div class="chips">${chips}</div>` : ''}
    ${cards ? `<div class="cards">${cards}</div>` : ''}
    <div class="tw"><table><thead>${head}</thead><tbody>${body || empty}${rows.length ? foot : ''}</tbody></table></div>
    ${o.note ? `<p class="note">${htmlEsc(o.note)}</p>` : ''}
    <footer><span>MilkShell · Data from the SmartX portal</span><span class="pg"></span></footer>
  `;
}

export function exportPDF<T>(title: string, cols: ExportCol<T>[], rows: T[], options: PdfOptions = {}) {
  const report = window.open('', '_blank', 'width=1100,height=760');
  if (!report) return;
  const landscape = options.landscape ?? cols.length > 8;

  report.document.write(`<!doctype html>
    <html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${htmlEsc(title)}</title>
      <style>
        :root { color-scheme: light; --deep:#0b1a3d; --brand:#2563eb; --light:#60a5fa; --line:#cddbf3; --soft:#f1f5fe; --mute:#5b6b8f; }
        * { box-sizing: border-box; }
        body { margin: 0; padding: 28px; color: var(--deep); background: #fff; font: 12px/1.45 Inter, "Segoe UI", ui-sans-serif, system-ui, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .top { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; padding: 18px 22px; color: var(--deep); border-radius: 16px; border: 1px solid #bcd0f7; border-bottom: 4px solid var(--brand); background: linear-gradient(120deg, #eaf1ff 0%, #dbe8ff 60%, #cfe0ff 100%); }
        .logo { display: grid; width: 50px; height: 50px; flex: 0 0 auto; place-items: center; border-radius: 15px; background: linear-gradient(135deg, #2563eb, #60a5fa); box-shadow: 0 4px 12px rgba(37,99,235,.45); }
        .logo.own { width: auto; min-width: 0; height: auto; padding: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
        .ttl { min-width: 0; flex: 1; }
        .top img.brandlogo { mix-blend-mode: multiply; }
        .eyebrow { margin: 0 0 3px; color: var(--brand); font-size: 9.5px; font-weight: 800; letter-spacing: .16em; }
        h1 { margin: 0; font-size: 22px; line-height: 1.2; overflow-wrap: anywhere; }
        .top .sub { margin: 4px 0 0; color: var(--mute); font-size: 12px; }
        .top.center { display: grid; grid-template-columns: 1fr auto 1fr; }
        .top.center .ttl { text-align: center; }
        .top.center .logo { justify-self: start; }
        .top.center .stamp { justify-self: end; }
        .stamp { display: grid; gap: 1px; text-align: right; font-size: 10px; color: var(--mute); white-space: nowrap; }
        .stamp b { color: var(--deep); font-size: 11.5px; }
        .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
        .chip { padding: 4px 11px; border: 1px solid var(--line); border-radius: 999px; background: var(--soft); font-size: 11px; }
        .chip b { margin-right: 6px; color: var(--brand); font-weight: 700; }
        .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 16px; }
        .card { padding: 11px 14px; border: 1px solid var(--line); border-left: 4px solid var(--brand); border-radius: 12px; background: #fff; }
        .card.ok { border-left-color: #26a06a; } .card.warn { border-left-color: #e09628; } .card.danger { border-left-color: #da4e4e; }
        .card p { margin: 0; color: var(--mute); font-size: 10.5px; font-weight: 600; }
        .card strong { display: block; margin-top: 2px; font-size: 17px; letter-spacing: -.01em; }
        .tw { overflow-x: auto; border-radius: 12px; }
        table { width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; font-size: 11px; }
        thead { display: table-header-group; }
        th { padding: 9px 9px; color: #fff; background: var(--brand); text-align: left; font-weight: 700; white-space: nowrap; border-right: 1px solid rgba(255,255,255,.18); }
        th.grp { background: #1d4fbf; text-align: center; font-size: 11.5px; letter-spacing: .02em; }
        tr.sub th { background: #3b82f6; }
        th.r, td.r { text-align: right; font-variant-numeric: tabular-nums; }
        td.c { text-align: center; }
        td { padding: 7px 9px; border-top: 1px solid var(--line); border-right: 1px solid #e3ebfa; vertical-align: top; }
        tbody tr:nth-child(even) td { background: var(--soft); }
        tr.total td { padding: 10px 9px; border-top: 2px solid var(--brand); background: #e3ecfd !important; font-weight: 800; font-variant-numeric: tabular-nums; }
        td.empty { padding: 28px; text-align: center; color: var(--mute); }
        .note { margin: 12px 0 0; color: var(--mute); font-size: 10.5px; }
        footer { display: flex; justify-content: space-between; margin-top: 18px; padding-top: 9px; border-top: 1px solid var(--line); color: var(--mute); font-size: 10px; }
        @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 12mm 10mm 14mm; @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 9px sans-serif; color: #5b6b8f; } }
        @media print { body { padding: 0; } .tw { overflow: visible; } tr { break-inside: avoid; } .top, .cards, .chips { break-inside: avoid; } }
        @media (max-width: 480px) { h1 { font-size: 18px; } .logo { width: 42px; height: 42px; } .cards { grid-template-columns: 1fr 1fr; } }
        @media (max-width: 700px) { body { padding: 14px; } .top { flex-wrap: wrap; } .top.center { display: flex; } .top.center .ttl { text-align: left; } .stamp { text-align: left; } table { font-size: 9px; } }
      </style>
    </head><body>${pdfBody(title, cols, rows, options)}</body></html>`);
  report.document.close();
  report.focus();
  printWhenImagesReady(report);
}