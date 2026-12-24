import { rupeesToPaise } from './money';

export type OrderStatus = 'planned' | 'ordered' | 'shipped' | 'delivered' | 'checked';

export interface OrderRecord {
  id: string;
  projectId: string;
  title: string;
  vendor: string;
  productLinks: string[];
  unitPricePaise: number;
  qty: number;
  orderNumber: string;
  courier: string;
  awb: string;
  status: OrderStatus;
  expectedDate: string; // YYYY-MM-DD
  unblocksTaskIds: string[];
  inventoryComponentName?: string;
  notes?: string;
}

export interface InvoiceRecord {
  id: string;
  projectId: string;
  orderId?: string;
  filename: string;
  vendor: string;
  invoiceNumber: string;
  invoiceDate: string; // YYYY-MM-DD
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  itemsSummary: string;
  confirmedByUser: boolean;
  localOnly: true; // never committed to Git
}

export interface ParsedInvoiceDraft {
  vendor: string;
  invoiceNumber: string;
  invoiceDate: string;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  itemsSummary: string;
  confidence: 'high' | 'medium' | 'low';
  warnings: string[];
}

export interface BudgetProcurementSummary {
  totalBudgetPaise: number;
  committedPaise: number; // ordered + shipped + delivered (not yet checked/invoiced)
  spentPaise: number; // logged expenses / confirmed invoices
  remainingPaise: number;
}

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  planned: ['ordered'],
  ordered: ['shipped', 'delivered'],
  shipped: ['delivered'],
  delivered: ['checked'],
  checked: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export function getNextOrderStatus(status: OrderStatus): OrderStatus | null {
  return VALID_TRANSITIONS[status][0] ?? null;
}

export function calculateProcurementSummary(
  totalBudgetPaise: number,
  orders: OrderRecord[],
  expensesPaise: number,
): BudgetProcurementSummary {
  const committedPaise = orders
    .filter((o) => o.status === 'ordered' || o.status === 'shipped' || o.status === 'delivered')
    .reduce((sum, o) => sum + o.unitPricePaise * o.qty, 0);
  const spentPaise = Math.max(0, Math.round(expensesPaise));
  const remainingPaise = Math.round(totalBudgetPaise) - spentPaise - committedPaise;
  return {
    totalBudgetPaise: Math.round(totalBudgetPaise),
    committedPaise,
    spentPaise,
    remainingPaise,
  };
}

export function sanitizeProductUrl(raw: string): { valid: boolean; normalized: string; domain: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, normalized: '', domain: '' };
  try {
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      return { valid: false, normalized: '', domain: '' };
    }
    return {
      valid: true,
      normalized: u.toString(),
      domain: u.hostname.replace(/^www\./, ''),
    };
  } catch {
    return { valid: false, normalized: '', domain: '' };
  }
}

export function buildCourierTrackingUrl(courier: string, awb: string): string | null {
  const cleanAwb = encodeURIComponent(awb.trim());
  if (!cleanAwb) return null;
  const c = courier.trim().toLowerCase();
  if (c.includes('delhivery')) return `https://www.delhivery.com/track/package/${cleanAwb}`;
  if (c.includes('bluedart') || c.includes('blue dart')) return `https://www.bluedart.com/tracking?trackFor=0&trackNo=${cleanAwb}`;
  if (c.includes('dtdc')) return `https://www.dtdc.in/tracking.asp?strCnno=${cleanAwb}`;
  if (c.includes('india post') || c.includes('speed post')) return `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx`;
  if (c.includes('fedex')) return `https://www.fedex.com/fedextrack/?trknbr=${cleanAwb}`;
  return `https://parcelsapp.com/en/tracking/${cleanAwb}`;
}

export function parseInvoiceTextLocal(text: string): ParsedInvoiceDraft {
  const warnings: string[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Vendor: explicit label or first meaningful header line
  const vendorMatch = text.match(/(?:Vendor|Seller|From|Sold By)\s*[:\-]\s*(.+)/i);
  const vendor = vendorMatch
    ? vendorMatch[1].trim()
    : (lines[0] ?? 'Unknown Vendor').slice(0, 60);

  // Invoice or order number
  const invMatch = text.match(/(?:Invoice\s*(?:No|Number|#)|Order\s*(?:No|Number|#)|Inv\s*#?)\s*[:\-]?\s*([A-Z0-9\-\/]{4,28})/i);
  const invoiceNumber = invMatch ? invMatch[1].trim().toUpperCase() : '';
  if (!invoiceNumber) warnings.push('Could not detect invoice number — enter manually before saving.');

  // Date YYYY-MM-DD or DD/MM/YYYY
  let invoiceDate = '';
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    invoiceDate = isoMatch[1];
  } else {
    const dmyMatch = text.match(/\b(\d{2})[\/\-](\d{2})[\/\-](20\d{2})\b/);
    if (dmyMatch) {
      invoiceDate = `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    }
  }
  if (!invoiceDate) {
    warnings.push('Could not detect invoice date — confirm the bill date.');
    invoiceDate = new Date().toISOString().slice(0, 10);
  }

  const parseMoney = (regex: RegExp): number | null => {
    const m = text.match(regex);
    if (!m) return null;
    const cleaned = m[1].replace(/,/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? rupeesToPaise(n) : null;
  };

  const subtotal = parseMoney(/(?:\bSubtotal|\bSub-Total|\bTaxable\s*Value)\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const tax = parseMoney(/(?:\bGST|\bIGST|\bCGST\+SGST|\bTax|\bVAT)(?:\s*\([^)]*\))?\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const total =
    parseMoney(/(?:\bGrand\s*Total|\bTotal\s*Amount|\bAmount\s*Paid)\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i) ??
    parseMoney(/(?:^|\n)\s*Total\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/im);

  const totalPaise = total ?? ((subtotal ?? 0) + (tax ?? 0));
  const subtotalPaise = subtotal ?? Math.max(0, totalPaise - (tax ?? 0));
  const taxPaise = tax ?? Math.max(0, totalPaise - subtotalPaise);

  if (total === null) {
    warnings.push('Total amount not matched automatically — verify exact total before saving.');
  }

  const itemsLine = text.match(/(?:Items|Description|Part)\s*[:\-]\s*(.+)/i);
  const itemsSummary = itemsLine ? itemsLine[1].trim() : lines.slice(1, 3).join('; ').slice(0, 120);

  const confidence: ParsedInvoiceDraft['confidence'] =
    warnings.length === 0 ? 'high' : warnings.length === 1 ? 'medium' : 'low';

  return {
    vendor,
    invoiceNumber,
    invoiceDate,
    subtotalPaise,
    taxPaise,
    totalPaise,
    itemsSummary,
    confidence,
    warnings,
  };
}

export function findDuplicateInvoice(
  candidate: { vendor: string; invoiceNumber: string; invoiceDate: string; totalPaise: number },
  existing: InvoiceRecord[],
): InvoiceRecord | null {
  const normVendor = candidate.vendor.trim().toLowerCase();
  const normInv = candidate.invoiceNumber.trim().toUpperCase();
  for (const inv of existing) {
    if (normInv && inv.invoiceNumber.trim().toUpperCase() === normInv) {
      return inv;
    }
    if (
      inv.vendor.trim().toLowerCase() === normVendor &&
      inv.invoiceDate === candidate.invoiceDate &&
      inv.totalPaise === candidate.totalPaise
    ) {
      return inv;
    }
  }
  return null;
}

/** 10 deterministic test fixtures for verifying local invoice parsing & duplicate detection. */
export const SAMPLE_INVOICE_FIXTURES: { id: string; text: string; expectedTotalPaise: number; expectedVendor: string }[] = [
  { id: 'fx-1', expectedVendor: 'Robu.in', expectedTotalPaise: 780000, text: 'Vendor: Robu.in\nInvoice No: ROBU-2026-1042\nDate: 2026-01-12\nItems: 4x Encoder Gearmotor 12V 300RPM\nSubtotal: ₹6,610.17\nGST (18%): ₹1,189.83\nGrand Total: ₹7,800.00' },
  { id: 'fx-2', expectedVendor: 'Evelta Electronics', expectedTotalPaise: 240000, text: 'Seller: Evelta Electronics\nOrder No: EV-88321\nDate: 15/01/2026\nDescription: 85mm All-Terrain Wheel Set\nSubtotal: Rs. 2,033.90\nGST: Rs. 366.10\nTotal: Rs. 2,400.00' },
  { id: 'fx-3', expectedVendor: 'Robocraze', expectedTotalPaise: 1450000, text: 'From: Robocraze\nInv # RCZ-5591\nDate: 2026-02-04\nPart: RPLiDAR A1M8 360 Scanner\nTaxable Value: INR 12,288.14\nIGST: INR 2,211.86\nTotal Amount: INR 14,500.00' },
  { id: 'fx-4', expectedVendor: 'Thingbits', expectedTotalPaise: 850000, text: 'Sold By: Thingbits\nInvoice Number: TB-99201\nDate: 2026-02-10\nItems: Single-Board Computer 8GB\nSubtotal: ₹7,203.39\nGST (18%): ₹1,296.61\nGrand Total: ₹8,500.00' },
  { id: 'fx-5', expectedVendor: 'Silverline Electronics', expectedTotalPaise: 112000, text: 'Vendor: Silverline Electronics\nInvoice #: SL-1142\nDate: 2026-02-14\nItems: M3 Brass Standoffs + Heat-set Inserts\nSubtotal: ₹949.15\nGST: ₹170.85\nTotal: ₹1,120.00' },
  { id: 'fx-6', expectedVendor: 'ProtoCentral', expectedTotalPaise: 325000, text: 'From: ProtoCentral\nOrder # PC-4410\nDate: 2026-02-19\nDescription: Custom PCB + Stencil\nSubtotal: ₹2,754.24\nGST: ₹495.76\nAmount Paid: ₹3,250.00' },
  { id: 'fx-7', expectedVendor: 'Numaker Studio', expectedTotalPaise: 149900, text: 'Vendor: Numaker Studio\nInvoice No: NM-7782\nDate: 2026-03-01\nItems: 1kg Matte Black PETG+ Spool\nSubtotal: ₹1,270.34\nGST: ₹228.66\nGrand Total: ₹1,499.00' },
  { id: 'fx-8', expectedVendor: 'Zbotic', expectedTotalPaise: 64000, text: 'Seller: Zbotic\nOrder No: ZB-3012\nDate: 05/03/2026\nPart: XT60 Male/Female Pair + 14AWG Silicone Wire\nSubtotal: ₹542.37\nTax: ₹97.63\nTotal: ₹640.00' },
  { id: 'fx-9', expectedVendor: 'Quartz Components', expectedTotalPaise: 89000, text: 'From: Quartz Components\nInv # QC-6120\nDate: 2026-03-09\nItems: SX1262 LoRa Module 868MHz\nSubtotal: ₹754.24\nGST: ₹135.76\nGrand Total: ₹890.00' },
  { id: 'fx-10', expectedVendor: 'Lion Circuits', expectedTotalPaise: 420000, text: 'Sold By: Lion Circuits\nInvoice No: LC-2026-399\nDate: 2026-03-14\nDescription: 2-Layer Matte Black Power Distribution PCB (qty 5)\nSubtotal: ₹3,559.32\nGST (18%): ₹640.68\nTotal Amount: ₹4,200.00' },
];
