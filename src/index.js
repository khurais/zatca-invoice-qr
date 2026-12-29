/**
 * zatca-invoice-qr
 *
 * Generate the QR code payload for a Saudi simplified tax invoice
 * (ZATCA e-invoicing, phase one / generation phase).
 *
 * The payload is a set of TLV (Tag-Length-Value) records encoded in
 * UTF-8 and then Base64-encoded, exactly as ZATCA specifies:
 *
 *   Tag 1: Seller name
 *   Tag 2: Seller VAT registration number (15 digits)
 *   Tag 3: Invoice timestamp (ISO 8601, UTC)
 *   Tag 4: Invoice total including VAT
 *   Tag 5: VAT amount
 *
 * Zero dependencies. Works in Node.js and modern browsers.
 *
 * @license MIT
 */

const TAGS = Object.freeze({
  SELLER_NAME: 1,
  VAT_NUMBER: 2,
  TIMESTAMP: 3,
  TOTAL_WITH_VAT: 4,
  VAT_AMOUNT: 5,
});

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Encode raw bytes as Base64 without relying on Buffer or btoa. */
function bytesToBase64(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += BASE64_ALPHABET[(triple >> 18) & 63];
    out += BASE64_ALPHABET[(triple >> 12) & 63];
    out += i + 1 < bytes.length ? BASE64_ALPHABET[(triple >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? BASE64_ALPHABET[triple & 63] : "=";
  }
  return out;
}

/** Decode a Base64 string into raw bytes. Throws on invalid input. */
function base64ToBytes(base64) {
  if (typeof base64 !== "string") {
    throw new TypeError("Base64 payload must be a string.");
  }
  const clean = base64.replace(/\s+/g, "");
  if (clean.length === 0 || clean.length % 4 !== 0) {
    throw new Error("Invalid Base64 payload length.");
  }
  const lookup = new Map([...BASE64_ALPHABET].map((ch, i) => [ch, i]));
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const chunk = clean.slice(i, i + 4);
    const padding = chunk.endsWith("==") ? 2 : chunk.endsWith("=") ? 1 : 0;
    if (padding > 0 && i + 4 !== clean.length) {
      throw new Error("Invalid Base64 padding.");
    }
    const values = [...chunk].map((ch) => {
      if (ch === "=") return 0;
      const value = lookup.get(ch);
      if (value === undefined) {
        throw new Error(`Invalid Base64 character: ${JSON.stringify(ch)}`);
      }
      return value;
    });
    const triple =
      (values[0] << 18) | (values[1] << 12) | (values[2] << 6) | values[3];
    bytes.push((triple >> 16) & 255);
    if (padding < 2) bytes.push((triple >> 8) & 255);
    if (padding < 1) bytes.push(triple & 255);
  }
  return new Uint8Array(bytes);
}

/** Build one TLV record: 1 tag byte + 1 length byte + UTF-8 value bytes. */
function tlvRecord(tag, value) {
  const valueBytes = textEncoder.encode(value);
  if (valueBytes.length > 255) {
    throw new RangeError(
      `Value for tag ${tag} is ${valueBytes.length} bytes; TLV length byte allows at most 255.`
    );
  }
  const record = new Uint8Array(2 + valueBytes.length);
  record[0] = tag;
  record[1] = valueBytes.length;
  record.set(valueBytes, 2);
  return record;
}

function requireNonEmptyString(value, field) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new TypeError(`${field} must be a non-empty string.`);
  }
  return value.trim();
}

function normalizeVatNumber(value) {
  const vatNumber = requireNonEmptyString(
    typeof value === "number" ? String(value) : value,
    "vatNumber"
  );
  if (!/^\d{15}$/.test(vatNumber)) {
    throw new RangeError(
      "vatNumber must be exactly 15 digits (Saudi VAT registration number)."
    );
  }
  return vatNumber;
}

function normalizeTimestamp(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    Number.isNaN(date.getTime())
  ) {
    throw new TypeError(
      "timestamp must be a valid Date or an ISO 8601 date-time string."
    );
  }
  // ZATCA examples use UTC ISO 8601 with second precision, e.g. 2022-04-25T15:30:00Z
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function normalizeAmount(value, field) {
  const amount = typeof value === "string" ? Number(value) : value;
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new TypeError(`${field} must be a finite number or numeric string.`);
  }
  if (amount < 0) {
    throw new RangeError(`${field} must not be negative.`);
  }
  return amount;
}

function formatAmount(amount) {
  return amount.toFixed(2);
}

/**
 * Validate invoice fields and return their normalized string forms.
 *
 * @param {object} invoice
 * @param {string} invoice.sellerName   Seller name (Arabic or English).
 * @param {string} invoice.vatNumber    15-digit VAT registration number.
 * @param {Date|string} invoice.timestamp Invoice date-time.
 * @param {number|string} invoice.totalWithVat Invoice total including VAT.
 * @param {number|string} invoice.vatAmount    VAT amount.
 * @returns {{sellerName: string, vatNumber: string, timestamp: string,
 *            totalWithVat: string, vatAmount: string}}
 */
export function validateInvoice(invoice) {
  if (invoice === null || typeof invoice !== "object") {
    throw new TypeError("invoice must be an object.");
  }
  const sellerName = requireNonEmptyString(invoice.sellerName, "sellerName");
  const vatNumber = normalizeVatNumber(invoice.vatNumber);
  const timestamp = normalizeTimestamp(invoice.timestamp);
  const total = normalizeAmount(invoice.totalWithVat, "totalWithVat");
  const vat = normalizeAmount(invoice.vatAmount, "vatAmount");
  if (vat > total) {
    throw new RangeError("vatAmount must not exceed totalWithVat.");
  }
  return {
    sellerName,
    vatNumber,
    timestamp,
    totalWithVat: formatAmount(total),
    vatAmount: formatAmount(vat),
  };
}

/**
 * Generate the Base64 TLV payload to embed in the invoice QR code.
 *
 * @example
 * const payload = generateInvoiceQr({
 *   sellerName: "شركة المثال",
 *   vatNumber: "310122393500003",
 *   timestamp: "2026-01-15T10:30:00Z",
 *   totalWithVat: 1150,
 *   vatAmount: 150,
 * });
 *
 * @param {object} invoice See {@link validateInvoice}.
 * @returns {string} Base64-encoded TLV payload.
 */
export function generateInvoiceQr(invoice) {
  const fields = validateInvoice(invoice);
  const records = [
    tlvRecord(TAGS.SELLER_NAME, fields.sellerName),
    tlvRecord(TAGS.VAT_NUMBER, fields.vatNumber),
    tlvRecord(TAGS.TIMESTAMP, fields.timestamp),
    tlvRecord(TAGS.TOTAL_WITH_VAT, fields.totalWithVat),
    tlvRecord(TAGS.VAT_AMOUNT, fields.vatAmount),
  ];
  const totalLength = records.reduce((sum, record) => sum + record.length, 0);
  const payload = new Uint8Array(totalLength);
  let offset = 0;
  for (const record of records) {
    payload.set(record, offset);
    offset += record.length;
  }
  return bytesToBase64(payload);
}

/**
 * Decode a Base64 TLV payload back into invoice fields.
 * Useful for verifying a QR payload before printing it.
 *
 * @param {string} base64 Payload produced by {@link generateInvoiceQr}.
 * @returns {{sellerName: string, vatNumber: string, timestamp: string,
 *            totalWithVat: string, vatAmount: string}}
 */
export function decodeInvoiceQr(base64) {
  const bytes = base64ToBytes(base64);
  const values = new Map();
  let offset = 0;
  while (offset < bytes.length) {
    if (offset + 2 > bytes.length) {
      throw new Error("Truncated TLV record header.");
    }
    const tag = bytes[offset];
    const length = bytes[offset + 1];
    const start = offset + 2;
    const end = start + length;
    if (end > bytes.length) {
      throw new Error(`Truncated TLV value for tag ${tag}.`);
    }
    let value;
    try {
      value = textDecoder.decode(bytes.subarray(start, end));
    } catch {
      throw new Error(`Value for tag ${tag} is not valid UTF-8.`);
    }
    if (values.has(tag)) {
      throw new Error(`Duplicate TLV tag ${tag}.`);
    }
    values.set(tag, value);
    offset = end;
  }
  const required = [
    [TAGS.SELLER_NAME, "sellerName"],
    [TAGS.VAT_NUMBER, "vatNumber"],
    [TAGS.TIMESTAMP, "timestamp"],
    [TAGS.TOTAL_WITH_VAT, "totalWithVat"],
    [TAGS.VAT_AMOUNT, "vatAmount"],
  ];
  const invoice = {};
  for (const [tag, field] of required) {
    if (!values.has(tag)) {
      throw new Error(`Missing required TLV tag ${tag} (${field}).`);
    }
    invoice[field] = values.get(tag);
  }
  return invoice;
}

export { TAGS };
export default generateInvoiceQr;
