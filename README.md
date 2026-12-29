# zatca-invoice-qr

Generate and decode the QR code payload for a Saudi simplified tax invoice
(ZATCA e-invoicing, phase one) in JavaScript / TypeScript.

[العربية](README.ar.md)

The payload is five TLV (Tag-Length-Value) records, UTF-8 encoded and then
Base64-encoded, exactly as ZATCA specifies:

| Tag | Field |
| --- | --- |
| 1 | Seller name |
| 2 | Seller VAT registration number (15 digits) |
| 3 | Invoice timestamp (ISO 8601, UTC) |
| 4 | Invoice total including VAT |
| 5 | VAT amount |

Zero dependencies. Works in Node.js 18+ and modern browsers. TypeScript
types are included.

## Install

```bash
npm install zatca-invoice-qr
```

## Usage

```js
import { generateInvoiceQr, decodeInvoiceQr } from "zatca-invoice-qr";

const payload = generateInvoiceQr({
  sellerName: "شركة المثال للتجارة",
  vatNumber: "300123456700003",
  timestamp: new Date(),
  totalWithVat: 1150,
  vatAmount: 150,
});

// Render `payload` as a QR image with any QR library you already use.
console.log(payload);

// Verify a payload by decoding it back:
console.log(decodeInvoiceQr(payload));
// {
//   sellerName: "شركة المثال للتجارة",
//   vatNumber: "300123456700003",
//   timestamp: "2026-01-15T10:30:00Z",
//   totalWithVat: "1150.00",
//   vatAmount: "150.00"
// }
```

## API

### `generateInvoiceQr(invoice): string`

Validates the fields and returns the Base64 TLV payload.

- `sellerName` — non-empty string (Arabic or English).
- `vatNumber` — exactly 15 digits.
- `timestamp` — a `Date` or ISO 8601 string; normalized to UTC with second
  precision.
- `totalWithVat` / `vatAmount` — number or numeric string, not negative,
  VAT must not exceed the total; formatted with two decimals.

Throws `TypeError` / `RangeError` with a clear message on invalid input.

### `decodeInvoiceQr(base64): object`

Parses a payload back into the five fields. Throws on malformed Base64,
truncated or duplicate TLV records, invalid UTF-8, or missing tags.

### `validateInvoice(invoice): object`

Returns the normalized field strings without generating a payload.

## Scope

This library covers the **phase-one** QR payload only. It does not sign
invoices, generate UBL XML, or talk to the Fatoora portal (phase two), and
it does not render the QR image itself — pass the payload to your QR
renderer of choice.

## Tests

```bash
npm test
npm run example
```

## License

MIT © Ahmed Saif Al Din
