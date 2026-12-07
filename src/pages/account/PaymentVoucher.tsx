import type * as React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, HandCoins, Save, Trash2, Wallet } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ExportBar, type ExportAction } from '../../components/ui/ExportBar';
import { Field, SelectField, TextField } from '../../components/ui/Fields';
import { FormSection } from '../../components/ui/FormSection';
import { IconButton } from '../../components/ui/IconButton';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { Panel } from '../../components/ui/Panel';
import { SearchSelect } from '../../components/operations/ui/SearchSelect';
import { Segmented } from '../../components/ui/Segmented';
import { TableToolbar } from '../../components/ui/TableToolbar';
import { TableSearch } from '../../components/ui/TableSearch';
import { filterRows } from '../../lib/tableSearch';
import { Toast } from '../../components/ui/Toast';
import { VoucherSummary, HERO_CLASS } from '../../components/account/VoucherSummary';
import { useCentreOptions } from '../../hooks/useCentres';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import { useVoucherLookups } from '../../hooks/useVoucherLookups';
import { exportExcel, type ExportTable } from '../../assets/excel/exporters';
import { nf, toISO } from '../../lib/format';
import { cn } from '../../lib/cn';
import {
  deletePaymentVoucher,
  getDeductionTypes,
  getLedgers,
  getPaymentVouchers,
  savePaymentVoucher,
} from '../../services/account/paymentVoucher.api';
import { PAYMENT_MODES, type VoucherRow } from '../../services/account/voucher.common';

const money = (n: number): string => `₹${nf(n, 2)}`;
const dash = (v: string): string => v || '—';
const messageOf = (e: unknown, fallback: string): string => (e instanceof Error && e.message ? e.message : fallback);

interface Errors {
  farmer?: string;
  deduction?: string;
  ledger?: string;
  amount?: string;
}

const PaymentVoucher: React.FC = () => {
  const toast = useToast();
  const centres = useCentreOptions();
  const centreOptions = useMemo(() => centres.map((c) => ({ value: c.id, label: c.label })), [centres]);

  const [date, setDate] = useState(() => toISO(new Date()));
  const [vlc, setVlc] = useState('');
  const [deduction, setDeduction] = useState('');
  const [farmer, setFarmer] = useState('');
  const [mode, setMode] = useState(PAYMENT_MODES[0]?.value ?? 'Bank');
  const [ledger, setLedger] = useState('');
  const [amount, setAmount] = useState('');
  const [narration, setNarration] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const [rows, setRows] = useState<VoucherRow[]>([]);
  const [needle, setNeedle] = useState('');
  const [loading, setLoading] = useState(false);
  const [toDelete, setToDelete] = useState<VoucherRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const vlcId = vlc || centreOptions[0]?.value || '';
  const lookups = useVoucherLookups(vlcId, { loadLedgers: getLedgers, loadDeductions: getDeductionTypes }, mode);
  const deductionId = deduction || lookups.deductions[0]?.value || '';
  const ledgerId = lookups.ledgers.some((l) => l.value === ledger) ? ledger : (lookups.ledgers[0]?.value ?? '');

  const farmerPick = lookups.farmerOptions.find((f) => f.value === farmer);
  const farmerName = farmerPick ? farmerPick.label.split(' | ').slice(1).join(' | ') : '';
  const amountN = parseFloat(amount);

  const loadList = useCallback(async (): Promise<number | null> => {
    if (!vlcId || !date) return null;
    setLoading(true);
    try {
      const list = await getPaymentVouchers(vlcId, date);
      setRows(list);
      return list.length;
    } catch (e) {
      setRows([]);
      toast.show(messageOf(e, 'Could not load payment vouchers'));
      return null;
    } finally {
      setLoading(false);
    }
  }, [vlcId, date]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const shownRows = useMemo(
    () => filterRows(rows, needle, (r) => [r.id, r.code, r.name, r.farmerId, r.farmerName, r.date, r.amount, r.narration]),
    [rows, needle],
  );
  const pager = usePagination(shownRows, 100);
  const shownTotal = useMemo(() => shownRows.reduce((sum, r) => sum + r.amount, 0), [shownRows]);
  const total = useMemo(() => rows.reduce((sum, r) => sum + r.amount, 0), [rows]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found: Errors = {};
    if (!deductionId) found.deduction = 'Choose a deduction type.';
    if (!farmer) found.farmer = 'Select a farmer.';
    if (!ledgerId) found.ledger = 'Choose an account ledger.';
    if (!Number.isFinite(amountN) || amountN <= 0) found.amount = 'Enter an amount above zero.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    const before = rows.length;
    try {
      const reply = await savePaymentVoucher({
        vlcid: vlcId,
        farmerId: farmer,
        date,
        amount,
        deductionType: deductionId,
        paymentMode: mode,
        ledgerId,
        farmerCode: farmerPick?.masterCode,
        ledgerType: lookups.ledgers.find((l) => l.value === ledgerId)?.type,
        narration,
      });
      toast.show(reply && reply.length < 80 ? reply : 'Payment voucher saved');
      setAmount('');
      setNarration('');
      setFarmer('');
      let count = await loadList();
      for (let i = 0; i < 3 && count !== null && count <= before; i++) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        count = await loadList();
      }
    } catch (err) {
      toast.show(messageOf(err, 'Could not save the payment voucher'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    try {
      await deletePaymentVoucher(toDelete.id, vlcId, date);
      toast.show('Payment voucher deleted');
      setToDelete(null);
      await loadList();
    } catch (err) {
      toast.show(messageOf(err, 'Could not delete the payment voucher'));
    } finally {
      setDeleting(false);
    }
  };

  const centreLabel = centreOptions.find((c) => c.value === vlcId)?.label ?? '';
  const ledgerLabel = lookups.ledgers.find((l) => l.value === ledgerId)?.label ?? '';
  const deductionLabel = lookups.deductions.find((d) => d.value === deductionId)?.label ?? '';

  const columns: Column<VoucherRow>[] = [
    { key: 'id', header: 'Id', cell: (r) => <span className="tnum font-semibold">{dash(r.id)}</span>, mobile: 'title' },
    { key: 'code', header: 'Code', cell: (r) => <span className="tnum">{dash(r.code)}</span> },
    { key: 'name', header: 'Name', cell: (r) => dash(r.name) },
    { key: 'farmerId', header: 'Farmer Id', cell: (r) => <span className="tnum">{dash(r.farmerId)}</span> },
    { key: 'farmerName', header: 'Farmer Name', cell: (r) => dash(r.farmerName) },
    { key: 'amount', header: 'Amount', align: 'right', cell: (r) => <span className="tnum font-semibold">{money(r.amount)}</span> },
    {
      key: 'action',
      header: 'Action',
      align: 'center',
      mobile: 'action',
      cell: (r) => <div className="flex justify-center"><IconButton icon={Trash2} tone="danger" className="!bg-danger/10 !text-danger hover:!bg-danger/20" label={`Delete voucher ${r.id}`} disabled={!r.id} onClick={() => setToDelete(r)} /></div>,
    },
  ];

  const buildTable = (): ExportTable => ({
    filename: `payment-voucher-${date}`,
    title: 'Payment voucher',
    subtitle: `${centreLabel} · ${date}`,
    columns: [
      { header: 'Id' },
      { header: 'Code' },
      { header: 'Name' },
      { header: 'Farmer Id' },
      { header: 'Farmer Name' },
      { header: 'Amount', type: 'money' },
    ],
    rows: shownRows.map((r) => [r.id, r.code, r.name, r.farmerId, r.farmerName, r.amount]),
    totals: ['Total', '', '', '', '', shownTotal],
  });

  const exportAction: ExportAction = {
    id: 'excel',
    label: 'Excel Export',
    icon: FileSpreadsheet,
    variant: 'primary',
    run: async () => {
      try {
        await exportExcel(buildTable());
        toast.show(`Exported ${shownRows.length} vouchers as Excel`);
      } catch {
        toast.show('Export failed. Please try again.');
      }
    },
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader title="Payment Voucher" subtitle="Pay out advances and deductions to a farmer from a bank or cash ledger." />

      <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card">
          <header className={cn('relative flex items-center gap-4 overflow-hidden px-5 py-4 text-white', HERO_CLASS.payment)}>
            <div className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-glow/30 blur-3xl" aria-hidden />
            <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/15">
              <HandCoins size={24} aria-hidden />
            </span>
            <div className="relative min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold leading-tight">Payment Voucher</h2>
              <p className="mt-0.5 truncate text-sm text-white/70">
                {centreLabel || '—'} · {mode}
              </p>
            </div>
            <span className="relative shrink-0 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">Debit</span>
          </header>

          <form onSubmit={(e) => void submit(e)} noValidate className="space-y-6 p-4 sm:p-5">
            <FormSection step={1} title="Voucher" description="Date, centre and deduction type" bodyClassName="grid gap-4 sm:grid-cols-6">
              <TextField wrapperClassName="sm:col-span-2" label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <SelectField
                wrapperClassName="sm:col-span-4"
                label="VLC Name"
                value={vlcId}
                onChange={(v) => {
                  setVlc(v);
                  setDeduction('');
                  setFarmer('');
                }}
                options={centreOptions}
              />
              <SelectField
                wrapperClassName="sm:col-span-6"
                label="Deduction Type"
                value={deductionId}
                onChange={setDeduction}
                options={lookups.deductions}
                error={errors.deduction}
              />
            </FormSection>

            <FormSection step={2} title="Farmer" description="Who receives this payment" className="border-t border-line pt-6" bodyClassName="grid gap-4 sm:grid-cols-6">
              <Field label="Farmer" className="sm:col-span-6" error={errors.farmer}>
                <SearchSelect
                  aria-label="Farmer"
                  value={farmer}
                  onChange={(v) => {
                    setFarmer(v);
                    setErrors((x) => ({ ...x, farmer: undefined }));
                  }}
                  options={lookups.farmerOptions}
                  placeholder={lookups.farmerStatus === 'loading' ? 'Loading farmers…' : '-- select farmer --'}
                  searchPlaceholder="Search farmer code or name"
                />
              </Field>
            </FormSection>

            <FormSection step={3} title="Payment" description="Mode, ledger and amount" className="border-t border-line pt-6" bodyClassName="grid gap-4 sm:grid-cols-6">
              <Field label="Payment Mode" className="sm:col-span-2">
                <Segmented label="Payment Mode" value={mode} options={PAYMENT_MODES} onChange={setMode} className="w-full [&>button]:flex-1" />
              </Field>
              <SelectField wrapperClassName="sm:col-span-4" label="Account Ledger" value={ledgerId} onChange={setLedger} options={lookups.ledgers} error={errors.ledger} />
              <TextField
                wrapperClassName="sm:col-span-2"
                label="Amount"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setErrors((x) => ({ ...x, amount: undefined }));
                }}
                error={errors.amount}
              />
              <TextField wrapperClassName="sm:col-span-4" label="Narration" value={narration} onChange={(e) => setNarration(e.target.value)} autoComplete="off" />
            </FormSection>

            {lookups.failed && (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1 text-ink">Some lists could not be loaded.</span>
                <Button size="sm" variant="outline" onClick={lookups.retry}>
                  Retry
                </Button>
              </div>
            )}

            <div className="border-t border-line pt-5">
              <Button type="submit" size="lg" icon={<Save size={16} aria-hidden />} loading={saving} className="h-11 w-full bg-gradient-to-r from-brand to-glow">
                Submit
              </Button>
            </div>
          </form>
        </section>

        <div className="xl:sticky xl:top-20">
          <VoucherSummary
            tone="payment"
            icon={Wallet}
            heading="Payment amount"
            amount={Number.isFinite(amountN) ? amountN : 0}
            farmerId={farmer}
            farmerName={farmerName}
            details={[
              ['Date', date],
              ['Centre', centreLabel],
              ['Deduction', deductionLabel],
              ['Mode', mode],
              ['Ledger', ledgerLabel],
            ]}
            count={rows.length}
            total={total}
          />
        </div>
      </div>

      <Panel bodyClassName="!p-0">
        <TableToolbar
          from={pager.from}
          to={pager.to}
          total={pager.total}
          pageSize={pager.pageSize}
          onPageSize={pager.setPageSize}
          filters={
            <>
              <Badge tone="brand">{date}</Badge>
              <TableSearch
                value={needle}
                onChange={(v) => {
                  setNeedle(v);
                  pager.reset();
                }}
              />
            </>
          }
          actions={<ExportBar actions={[exportAction]} disabled={shownRows.length === 0} />}
        />
        {!loading && rows.length === 0 ? (
          <EmptyState icon={HandCoins} title="No payment vouchers" text="Vouchers saved for this centre and date will appear here." />
        ) : (
          <DataTable columns={columns} rows={pager.visible} rowKey={(r) => r.key} ariaLabel="Payment vouchers" minWidth={860} loading={loading} />
        )}
        {rows.length > 0 && <Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} onPage={pager.goTo} onPageSize={pager.setPageSize} showSize={false} />}
      </Panel>

      <ConfirmDialog open={!!toDelete} title="Delete this voucher?" busy={deleting} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}>
        {toDelete && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-mute">Id</dt>
            <dd className="tnum font-semibold">{dash(toDelete.id)}</dd>
            <dt className="text-mute">Farmer</dt>
            <dd className="min-w-0 font-semibold break-words">{dash([toDelete.farmerId, toDelete.farmerName].filter(Boolean).join(' | '))}</dd>
            <dt className="text-mute">Amount</dt>
            <dd className="tnum font-semibold">{money(toDelete.amount)}</dd>
          </dl>
        )}
      </ConfirmDialog>

      <Toast message={toast.message} onClose={toast.close} />
    </div>
  );
};

export default PaymentVoucher;