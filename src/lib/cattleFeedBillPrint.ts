import type { CfBill } from "../services/billing/cattleFeed.api";
import { brandImgHtml, getBrandLogo, type BrandLogo } from "./brandLogo";
import { BILL_CSS, PAGE_CSS, esc, type BillPrintInfo } from "./farmerBillPrint";

/**
 * CattleFeed Farmer Bill - Print in the SAME format as the Farmer Bill (farmerBillPrint.ts):
 * A4 portrait, bill box centred (164 mm) with free space left / right, same header, chips, tables,
 * summary boxes and signature lines, max 2 bills per page with a cut line, a bill is never split.
 * Nothing prints by itself - the dialog opens only when "Print Bill" is clicked on the new page.
 */
const HEADS = ["Date", "Particulars", "Qty", "Rate", "Sale", "Receipt", "Payment Mode", "Balance"];

const n = (v: number) => (v === 0 ? "-" : String(Math.round(v * 100) / 100));
const amt = (v: number) => String(Math.round(v * 100) / 100);
const label = (b: CfBill) => `${b.farmerId} ${b.farmerName}`.trim();
const contactLine = (i: BillPrintInfo) =>
  [i.phone ? `Ph: ${i.phone}` : "", i.gst ? `GST: ${i.gst}` : ""].filter(Boolean).join("  |  ");

function billHtml(b: CfBill, i: BillPrintInfo, range: string, generated: string, brand: BrandLogo | null, zoom = 1): string {
  const rows = b.lines
    .map(
      (l) =>
        `<tr><td>${esc(l.date)}</td><td>${esc(l.particulars)}</td><td class="r">${n(l.qty)}</td><td class="r">${n(l.rate)}</td><td class="r">${n(l.sale)}</td><td class="r">${n(l.receipt)}</td><td>${esc(l.mode)}</td><td class="r"><b>${amt(l.balance)}</b></td></tr>`,
    )
    .join("");
  return `
  <section class="bill center"${zoom < 1 ? ` style="--pz:${zoom.toFixed(3)}"` : ""}>
    <header class="top">
      ${brand ? `<div class="logo own">${brandImgHtml(brand, 84, 240)}</div>` : `<div class="logo-sp"></div>`}
      <div class="ttl">
        <p class="eyebrow">${brand ? esc(brand.name.toUpperCase()) : "SMARTX · DAIRY PORTAL"}</p>
        <h1>${esc(i.dairy)}</h1>
        ${i.address ? `<p class="contact">${esc(i.address)}</p>` : ""}
        ${contactLine(i) ? `<p class="contact">${esc(contactLine(i))}</p>` : ""}
        <p class="sub">CattleFeed Farmer Bill · ${esc(range)}</p>
      </div>
      <div class="stamp"><span>Generated</span><b>${esc(generated)}</b></div>
    </header>
    <div class="chips">
      <span class="chip"><b>Village Id</b>${esc(i.villageId)}</span>
      <span class="chip"><b>Village Name</b>${esc(i.villageName)}</span>
      <span class="chip"><b>Farmer Name</b>${esc(label(b))}</span>
      <span class="chip"><b>Bill Period</b>${esc(range)}</span>
    </div>
    <div class="scroll"><table class="main">
      <thead><tr>${HEADS.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <div class="scroll"><table class="sum"><tbody><tr>
      <td><span>Total Sale</span><b>${amt(b.totalSale)}</b></td>
      <td><span>Total Receipt</span><b>${amt(b.totalReceipt)}</b></td>
      <td colspan="2" class="net"><span>Closing Balance</span><b>${amt(b.closing)}</b></td>
    </tr></tbody></table></div>
    <div class="sign"><span>Center Incharge Signature :</span><span>Producer Signature :</span></div>
    <footer><span>${brand ? esc(i.dairy) : "Dhara Dairy · Data from the SmartX portal"}</span></footer>
  </section>`;
}

/* summary table + signature styles (same as Farmer Bill, which keeps them inside its own CSS) */
const EXTRA_CSS = `
    table.sum { margin-top: 12px; }
    table.sum td { width: 25%; padding: 8px 12px; text-align: left; background: #fff !important; }
    table.sum td span { color: var(--mute); font-weight: 600; }
    table.sum td span::after { content: ":"; }
    table.sum td b { float: right; font-variant-numeric: tabular-nums; }
    table.sum td.net { background: #dcf0f1 !important; border-top: 2px solid var(--brand); }
    table.sum td.net span { color: var(--deep); font-weight: 800; }
    table.sum td.net b { font-size: 14px; }
    @media print {
      table.sum { margin-top: 5px; }
      table.sum td { height: 20px; padding: 0 6px; line-height: 18px; }
      table.sum td.net b { font-size: 11px; }
    }
`;

const SHEET_H = 1010;
const printHeight = (b: CfBill) =>
  70 + 5 + 21 + 6 + (1 + b.lines.length) * 16 + 2 + 5 + 20 + 2 + 34 + 18 + 8;

function planSheets(bills: CfBill[]) {
  const sheets: Array<Array<{ bill: CfBill; zoom: number }>> = [];
  let cur: Array<{ bill: CfBill; zoom: number }> = [];
  let used = 0;
  for (const bill of bills) {
    const h = printHeight(bill);
    const zoom = h > SHEET_H ? Math.max(0.45, SHEET_H / h) : 1;
    const eff = h * zoom;
    if (cur.length && (cur.length >= 2 || used + eff > SHEET_H)) {
      sheets.push(cur);
      cur = [];
      used = 0;
    }
    cur.push({ bill, zoom });
    used += eff;
  }
  if (cur.length) sheets.push(cur);
  return sheets;
}

export function printCattleFeedBills(bills: CfBill[], info: BillPrintInfo, range: string, title = "CattleFeed Farmer Bill"): boolean {
  const w = window.open("", "_blank");
  if (!w) return false;
  const brand = getBrandLogo();
  const generated = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const count = `${bills.length} farmer bill${bills.length === 1 ? "" : "s"}`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
  <style>
${BILL_CSS}${PAGE_CSS}${EXTRA_CSS}  </style></head><body>
  <div class="toolbar">
    <div class="what"><b>${esc(info.dairy)} · CattleFeed Farmer Bill</b>${esc(info.villageName)} · ${esc(range)} · ${esc(count)}</div>
    <button type="button" onclick="window.print()">Print Bill</button>
  </div>
  ${planSheets(bills)
    .map(
      (sh) =>
        `<div class="sheet${sh.length === 2 ? " two" : ""}">${sh
          .map((it) => billHtml(it.bill, info, range, generated, brand, it.zoom))
          .join('<div class="cut"></div>')}</div>`,
    )
    .join("")}
  <script>
    (function () {
      function fit() {
        var z = window.outerWidth && window.innerWidth ? window.outerWidth / window.innerWidth : 1;
        var f = z > 0.3 && z < 0.97 ? 1 / z : 1;
        document.documentElement.style.setProperty("--fit", f.toFixed(3));
      }
      fit();
      window.addEventListener("resize", fit);
    })();
  </script></body></html>`);
  w.document.close();
  w.focus();
  return true;
}
