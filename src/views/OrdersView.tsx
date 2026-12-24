import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  PackageCheck,
  Plus,
  Truck,
  Upload,
} from 'lucide-react';
import type { WorkspaceState } from '../types/domain';
import {
  SAMPLE_INVOICE_FIXTURES,
  buildCourierTrackingUrl,
  calculateProcurementSummary,
  findDuplicateInvoice,
  getNextOrderStatus,
  parseInvoiceTextLocal,
  sanitizeProductUrl,
  type OrderStatus,
} from '../core/procurement';
import { formatPaise, rupeesToPaise } from '../core/money';
import { Modal } from '../components/Modal';

interface OrdersViewProps {
  state: WorkspaceState;
  onConfirmInvoice: (invoice: Omit<WorkspaceState['invoices'][number], 'id' | 'confirmedByUser' | 'localOnly'>) => void;
  onAddOrder: (order: Omit<WorkspaceState['orders'][number], 'id'>) => void;
  onAdvanceOrder: (orderId: string, nextStatus: OrderStatus) => void;
}

export function OrdersView({
  state,
  onConfirmInvoice,
  onAddOrder,
  onAdvanceOrder,
}: OrdersViewProps) {
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [addOrderOpen, setAddOrderOpen] = useState(false);

  // Invoice local extraction confirmation state (every field confirmed before saving)
  const [rawInvoiceText, setRawInvoiceText] = useState(SAMPLE_INVOICE_FIXTURES[0].text);
  const [invFilename, setInvFilename] = useState('robu_gearmotors_invoice.pdf');
  const [draftVendor, setDraftVendor] = useState('');
  const [draftInvNum, setDraftInvNum] = useState('');
  const [draftDate, setDraftDate] = useState('');
  const [draftSubtotal, setDraftSubtotal] = useState('');
  const [draftTax, setDraftTax] = useState('');
  const [draftTotal, setDraftTotal] = useState('');
  const [draftItems, setDraftItems] = useState('');
  const [parsedOnce, setParsedOnce] = useState(false);
  const [userConfirmedFields, setUserConfirmedFields] = useState(false);

  // Add Order helper (single pasted link, no scraping/passwords)
  const [ordTitle, setOrdTitle] = useState('');
  const [ordVendor, setOrdVendor] = useState('');
  const [ordLink, setOrdLink] = useState('');
  const [ordPrice, setOrdPrice] = useState('');
  const [ordQty, setOrdQty] = useState('1');
  const [ordCourier, setOrdCourier] = useState('Delhivery');
  const [ordAwb, setOrdAwb] = useState('');

  const totalBomBudgetPaise = useMemo(
    () => state.bomItems.reduce((sum, b) => sum + b.qty * b.unitPricePaise, 0),
    [state.bomItems],
  );
  const totalSpentPaise = useMemo(
    () => state.expenses.reduce((sum, e) => sum + e.amountPaise, 0),
    [state.expenses],
  );
  const summary = useMemo(
    () => calculateProcurementSummary(totalBomBudgetPaise, state.orders, totalSpentPaise),
    [totalBomBudgetPaise, state.orders, totalSpentPaise],
  );

  const duplicateMatch = useMemo(() => {
    if (!parsedOnce) return null;
    return findDuplicateInvoice(
      {
        vendor: draftVendor,
        invoiceNumber: draftInvNum,
        invoiceDate: draftDate,
        totalPaise: rupeesToPaise(Number(draftTotal) || 0),
      },
      state.invoices,
    );
  }, [parsedOnce, draftVendor, draftInvNum, draftDate, draftTotal, state.invoices]);

  const handleRunLocalExtract = () => {
    const p = parseInvoiceTextLocal(rawInvoiceText);
    setDraftVendor(p.vendor);
    setDraftInvNum(p.invoiceNumber);
    setDraftDate(p.invoiceDate);
    setDraftSubtotal((p.subtotalPaise / 100).toFixed(2));
    setDraftTax((p.taxPaise / 100).toFixed(2));
    setDraftTotal((p.totalPaise / 100).toFixed(2));
    setDraftItems(p.itemsSummary);
    setParsedOnce(true);
    setUserConfirmedFields(false);
  };

  const handleSaveConfirmedInvoice = () => {
    if (!userConfirmedFields || !draftVendor.trim()) return;
    onConfirmInvoice({
      projectId: state.projects[0]?.id ?? 'prj-rover',
      filename: invFilename.trim() || 'invoice.pdf',
      vendor: draftVendor.trim(),
      invoiceNumber: draftInvNum.trim(),
      invoiceDate: draftDate || new Date().toISOString().slice(0, 10),
      subtotalPaise: rupeesToPaise(Number(draftSubtotal) || 0),
      taxPaise: rupeesToPaise(Number(draftTax) || 0),
      totalPaise: rupeesToPaise(Number(draftTotal) || 0),
      itemsSummary: draftItems.trim() || 'Hardware parts',
    });
    setInvoiceOpen(false);
    setParsedOnce(false);
    setUserConfirmedFields(false);
  };

  const handleAddOrder = () => {
    if (!ordTitle.trim()) return;
    const cleanUrl = sanitizeProductUrl(ordLink);
    onAddOrder({
      projectId: state.projects[0]?.id ?? 'prj-rover',
      title: ordTitle.trim(),
      vendor: ordVendor.trim() || cleanUrl.domain || 'Vendor',
      productLinks: cleanUrl.valid ? [cleanUrl.normalized] : [],
      unitPricePaise: rupeesToPaise(Number(ordPrice) || 0),
      qty: Math.max(1, Number(ordQty) || 1),
      orderNumber: '',
      courier: ordCourier.trim(),
      awb: ordAwb.trim(),
      status: 'planned',
      expectedDate: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10),
      unblocksTaskIds: [],
    });
    setOrdTitle('');
    setOrdLink('');
    setOrdPrice('');
    setAddOrderOpen(false);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Budget, Orders &amp; Invoices</h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Track planned orders, parcel AWBs, and local-only invoices (excluded from Git via <span className="font-mono">.gitignore</span>).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setInvoiceOpen(true);
              if (!parsedOnce) handleRunLocalExtract();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-2 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            <Upload className="h-3.5 w-3.5" />
            Extract invoice
          </button>
          <button
            type="button"
            onClick={() => setAddOrderOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#a34923] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#8c3d1d]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add order
          </button>
        </div>
      </div>

      {/* Budget vs Committed vs Spent vs Remaining */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-3.5 dark:border-white/10">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Planned Budget</div>
          <div className="mt-1 font-mono text-lg font-semibold">{formatPaise(summary.totalBudgetPaise, state.settings.currency)}</div>
        </div>
        <div className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-3.5 dark:border-white/10">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Committed (In Transit)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-amber-700 dark:text-amber-400">{formatPaise(summary.committedPaise, state.settings.currency)}</div>
        </div>
        <div className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-3.5 dark:border-white/10">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Spent (Confirmed)</div>
          <div className="mt-1 font-mono text-lg font-semibold">{formatPaise(summary.spentPaise, state.settings.currency)}</div>
        </div>
        <div className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-3.5 dark:border-white/10">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Remaining</div>
          <div className="mt-1 font-mono text-lg font-semibold text-[#a34923] dark:text-[#e08a5a]">{formatPaise(summary.remainingPaise, state.settings.currency)}</div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-xl border border-black/10 bg-[var(--wb-surface)] dark:border-white/10">
        <div className="border-b border-black/10 px-4 py-3 dark:border-white/10">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Truck className="h-4 w-4 text-[#a34923]" />
            Orders &amp; Parcel Tracking
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-black/10 text-[11px] uppercase tracking-wider text-neutral-500 dark:border-white/10">
              <tr>
                <th className="px-4 py-2.5">Item</th>
                <th className="px-4 py-2.5">Vendor</th>
                <th className="px-4 py-2.5 font-mono">Amount</th>
                <th className="px-4 py-2.5">Courier / AWB</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Next step</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {state.orders.map((ord) => {
                const next = getNextOrderStatus(ord.status);
                const trackUrl = buildCourierTrackingUrl(ord.courier, ord.awb);
                return (
                  <tr key={ord.id}>
                    <td className="px-4 py-3 font-medium">
                      {ord.title}
                      {ord.productLinks[0] && (
                        <a
                          href={ord.productLinks[0]}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-1.5 inline-flex items-center text-[#a34923] hover:underline dark:text-[#e08a5a]"
                          title="Open vendor link"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3">{ord.vendor}</td>
                    <td className="px-4 py-3 font-mono">{formatPaise(ord.unitPricePaise * ord.qty, state.settings.currency)}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {ord.awb ? (
                        trackUrl ? (
                          <a href={trackUrl} target="_blank" rel="noreferrer" className="text-[#a34923] hover:underline dark:text-[#e08a5a]">
                            {ord.courier} · {ord.awb}
                          </a>
                        ) : (
                          `${ord.courier} · ${ord.awb}`
                        )
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 capitalize font-medium">{ord.status}</td>
                    <td className="px-4 py-3 text-right">
                      {next ? (
                        <button
                          type="button"
                          onClick={() => onAdvanceOrder(ord.id, next)}
                          className="inline-flex items-center gap-1 rounded-md border border-black/15 px-2.5 py-1 text-[11px] font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                        >
                          {next === 'checked' ? <PackageCheck className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                          {next === 'checked' ? 'Check → Inventory' : `Mark ${next}`}
                        </button>
                      ) : (
                        <span className="text-[11px] text-neutral-400">Stocked</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmed Local Invoices */}
      <div className="overflow-hidden rounded-xl border border-black/10 bg-[var(--wb-surface)] dark:border-white/10">
        <div className="flex items-center justify-between border-b border-black/10 px-4 py-3 dark:border-white/10">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="h-4 w-4 text-[#a34923]" />
            Confirmed Local Invoices (Never committed to Git)
          </h2>
          <span className="font-mono text-[11px] text-neutral-500">docs/invoices/ · gitignored</span>
        </div>
        <div className="divide-y divide-black/5 text-xs dark:divide-white/5">
          {state.invoices.map((inv) => (
            <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div>
                <div className="font-medium">
                  {inv.vendor} <span className="font-mono text-neutral-500">#{inv.invoiceNumber || 'n/a'}</span>
                </div>
                <div className="text-[11px] text-neutral-500">
                  {inv.invoiceDate} · {inv.itemsSummary} · {inv.filename}
                </div>
              </div>
              <div className="font-mono font-semibold">
                {formatPaise(inv.totalPaise, state.settings.currency)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Invoice Confirmation Modal */}
      <Modal open={invoiceOpen} onClose={() => setInvoiceOpen(false)} title="Local Invoice Extraction & Confirmation" maxWidth="xl">
        <div className="space-y-3 text-xs">
          <div className="rounded-lg border border-black/10 bg-black/[0.02] p-2.5 text-neutral-600 dark:border-white/10 dark:text-neutral-400">
            Extraction runs locally in your browser. Review and confirm every field before saving — invoices stay strictly local and are excluded from Git.
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="font-medium">Paste extracted invoice text (or load a PDF/TXT file)</label>
              <button type="button" onClick={handleRunLocalExtract} className="text-[#a34923] hover:underline dark:text-[#e08a5a]">
                Re-parse text
              </button>
            </div>
            <textarea
              rows={4}
              value={rawInvoiceText}
              onChange={(e) => setRawInvoiceText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/15 bg-transparent p-2 font-mono text-[11px] dark:border-white/15"
            />
          </div>

          {duplicateMatch && (
            <div className="rounded-lg border border-amber-400 bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mr-1.5 inline h-3.5 w-3.5" />
              Possible duplicate invoice detected: {duplicateMatch.vendor} #{duplicateMatch.invoiceNumber} ({duplicateMatch.invoiceDate}).
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-neutral-500">Vendor</label>
              <input value={draftVendor} onChange={(e) => setDraftVendor(e.target.value)} className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 dark:border-white/15" />
            </div>
            <div>
              <label className="text-neutral-500">Invoice / Order #</label>
              <input value={draftInvNum} onChange={(e) => setDraftInvNum(e.target.value)} className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
            </div>
            <div>
              <label className="text-neutral-500">Date (YYYY-MM-DD)</label>
              <input value={draftDate} onChange={(e) => setDraftDate(e.target.value)} className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
            </div>
            <div>
              <label className="text-neutral-500">Filename (local only)</label>
              <input value={invFilename} onChange={(e) => setInvFilename(e.target.value)} className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
            </div>
            <div>
              <label className="text-neutral-500">Subtotal (₹)</label>
              <input value={draftSubtotal} onChange={(e) => setDraftSubtotal(e.target.value)} className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
            </div>
            <div>
              <label className="text-neutral-500">Tax / GST (₹)</label>
              <input value={draftTax} onChange={(e) => setDraftTax(e.target.value)} className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
            </div>
            <div>
              <label className="text-neutral-500 font-semibold">Grand Total (₹)</label>
              <input value={draftTotal} onChange={(e) => setDraftTotal(e.target.value)} className="mt-1 w-full rounded-lg border border-[#a34923]/50 bg-transparent px-2.5 py-1.5 font-mono font-semibold" />
            </div>
            <div>
              <label className="text-neutral-500">Items summary</label>
              <input value={draftItems} onChange={(e) => setDraftItems(e.target.value)} className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 dark:border-white/15" />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-black/10 p-2.5 dark:border-white/10">
            <input
              type="checkbox"
              checked={userConfirmedFields}
              onChange={(e) => setUserConfirmedFields(e.target.checked)}
            />
            <span>I verified vendor, date, invoice number, tax, and total amounts against the original bill.</span>
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setInvoiceOpen(false)} className="rounded-lg border border-black/15 px-3 py-1.5 dark:border-white/15">
              Cancel
            </button>
            <button
              type="button"
              disabled={!userConfirmedFields}
              onClick={handleSaveConfirmedInvoice}
              className="rounded-lg bg-[#a34923] px-3 py-1.5 font-medium text-white disabled:opacity-40"
            >
              Confirm &amp; save to expenses
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Order Modal */}
      <Modal open={addOrderOpen} onClose={() => setAddOrderOpen(false)} title="Add Planned Order">
        <div className="space-y-3 text-xs">
          <p className="text-neutral-500">Paste a single product link to save vendor info — no bulk scraping or shop passwords stored.</p>
          <input value={ordTitle} onChange={(e) => setOrdTitle(e.target.value)} placeholder="Part name" className="w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 dark:border-white/15" />
          <input value={ordLink} onChange={(e) => setOrdLink(e.target.value)} placeholder="Product URL (https://...)" className="w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 dark:border-white/15" />
          <div className="grid grid-cols-3 gap-2">
            <input value={ordVendor} onChange={(e) => setOrdVendor(e.target.value)} placeholder="Vendor" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-2 dark:border-white/15" />
            <input type="number" value={ordPrice} onChange={(e) => setOrdPrice(e.target.value)} placeholder="Unit ₹" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-2 font-mono dark:border-white/15" />
            <input type="number" min="1" value={ordQty} onChange={(e) => setOrdQty(e.target.value)} placeholder="Qty" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-2 font-mono dark:border-white/15" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input value={ordCourier} onChange={(e) => setOrdCourier(e.target.value)} placeholder="Courier" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-2 dark:border-white/15" />
            <input value={ordAwb} onChange={(e) => setOrdAwb(e.target.value)} placeholder="AWB / Tracking #" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-2 font-mono dark:border-white/15" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOrderOpen(false)} className="rounded-lg border border-black/15 px-3 py-1.5 dark:border-white/15">Cancel</button>
            <button type="button" onClick={handleAddOrder} className="rounded-lg bg-[#a34923] px-3 py-1.5 font-medium text-white">Save order</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
