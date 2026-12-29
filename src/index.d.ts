export interface InvoiceInput {
  /** Seller name (Arabic or English). */
  sellerName: string;
  /** 15-digit Saudi VAT registration number. */
  vatNumber: string;
  /** Invoice date-time: a Date or an ISO 8601 string. */
  timestamp: Date | string;
  /** Invoice total including VAT. */
  totalWithVat: number | string;
  /** VAT amount. Must not exceed totalWithVat. */
  vatAmount: number | string;
}

export interface NormalizedInvoice {
  sellerName: string;
  vatNumber: string;
  /** UTC ISO 8601 with second precision, e.g. "2026-01-15T10:30:00Z". */
  timestamp: string;
  /** Two-decimal string, e.g. "1150.00". */
  totalWithVat: string;
  /** Two-decimal string, e.g. "150.00". */
  vatAmount: string;
}

export declare const TAGS: Readonly<{
  SELLER_NAME: 1;
  VAT_NUMBER: 2;
  TIMESTAMP: 3;
  TOTAL_WITH_VAT: 4;
  VAT_AMOUNT: 5;
}>;

export declare function validateInvoice(invoice: InvoiceInput): NormalizedInvoice;

/** Generate the Base64 TLV payload to embed in the invoice QR code. */
export declare function generateInvoiceQr(invoice: InvoiceInput): string;

/** Decode a Base64 TLV payload back into invoice fields. */
export declare function decodeInvoiceQr(base64: string): NormalizedInvoice;

export default generateInvoiceQr;
