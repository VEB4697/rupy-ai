import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_INVOICE_FIXTURES,
  buildCourierTrackingUrl,
  calculateProcurementSummary,
  canTransitionOrderStatus,
  findDuplicateInvoice,
  parseInvoiceTextLocal,
  sanitizeProductUrl,
  type InvoiceRecord,
  type OrderRecord,
} from './procurement';

describe('procurement & invoice engine', () => {
  it('parses all 10 sample invoice fixtures accurately', () => {
    assert.equal(SAMPLE_INVOICE_FIXTURES.length, 10);
    for (const fx of SAMPLE_INVOICE_FIXTURES) {
      const parsed = parseInvoiceTextLocal(fx.text);
      assert.equal(parsed.totalPaise, fx.expectedTotalPaise, `Mismatch on ${fx.id}`);
      assert.equal(parsed.vendor, fx.expectedVendor, `Vendor mismatch on ${fx.id}`);
      assert.ok(parsed.invoiceNumber.length >= 4, `Missing invoice # on ${fx.id}`);
      assert.match(parsed.invoiceDate, /^2026-\d{2}-\d{2}$/, `Bad date on ${fx.id}`);
    }
  });

  it('detects duplicate invoices by invoice number or vendor+date+total', () => {
    const existing: InvoiceRecord[] = [
      {
        id: 'inv-1',
        projectId: 'p1',
        filename: 'robu.pdf',
        vendor: 'Robu.in',
        invoiceNumber: 'ROBU-2026-1042',
        invoiceDate: '2026-01-12',
        subtotalPaise: 661017,
        taxPaise: 118983,
        totalPaise: 780000,
        itemsSummary: 'Gearmotors',
        confirmedByUser: true,
        localOnly: true,
      },
    ];
    assert.ok(
      findDuplicateInvoice(
        { vendor: 'Different Name', invoiceNumber: 'robu-2026-1042', invoiceDate: '2026-09-09', totalPaise: 100 },
        existing,
      ),
    );
    assert.ok(
      findDuplicateInvoice(
        { vendor: 'robu.in', invoiceNumber: '', invoiceDate: '2026-01-12', totalPaise: 780000 },
        existing,
      ),
    );
    assert.equal(
      findDuplicateInvoice(
        { vendor: 'Evelta', invoiceNumber: 'EV-999', invoiceDate: '2026-02-01', totalPaise: 240000 },
        existing,
      ),
      null,
    );
  });

  it('computes budget vs committed vs spent vs remaining accurately', () => {
    const orders: OrderRecord[] = [
      { id: 'o1', projectId: 'p1', title: 'Motors', vendor: 'Robu', productLinks: [], unitPricePaise: 780000, qty: 1, orderNumber: '1', courier: 'Delhivery', awb: '123', status: 'shipped', expectedDate: '2026-01-15', unblocksTaskIds: [] },
      { id: 'o2', projectId: 'p1', title: 'LiDAR', vendor: 'Robocraze', productLinks: [], unitPricePaise: 1450000, qty: 1, orderNumber: '', courier: '', awb: '', status: 'planned', expectedDate: '2026-02-15', unblocksTaskIds: [] },
    ];
    const summary = calculateProcurementSummary(4770000, orders, 650000);
    assert.equal(summary.committedPaise, 780000);
    assert.equal(summary.spentPaise, 650000);
    assert.equal(summary.remainingPaise, 3340000);
  });

  it('enforces order status transitions and sanitizes URLs', () => {
    assert.equal(canTransitionOrderStatus('planned', 'ordered'), true);
    assert.equal(canTransitionOrderStatus('ordered', 'shipped'), true);
    assert.equal(canTransitionOrderStatus('delivered', 'checked'), true);
    assert.equal(canTransitionOrderStatus('checked', 'ordered'), false);

    assert.equal(sanitizeProductUrl('https://robu.in/product/motor').domain, 'robu.in');
    assert.equal(sanitizeProductUrl('javascript:alert(1)').valid, false);
    assert.match(buildCourierTrackingUrl('Delhivery', 'DLV9911') ?? '', /delhivery\.com/);
  });
});
