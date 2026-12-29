import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateInvoiceQr,
  decodeInvoiceQr,
  validateInvoice,
  TAGS,
} from "../src/index.js";

const sample = {
  sellerName: "Bobs Records",
  vatNumber: "310122393500003",
  timestamp: "2022-04-25T15:30:00Z",
  totalWithVat: 1000,
  vatAmount: 150,
};

/** Independently build the expected payload with Node's Buffer. */
function expectedPayload(fields) {
  const records = [
    [TAGS.SELLER_NAME, fields.sellerName],
    [TAGS.VAT_NUMBER, fields.vatNumber],
    [TAGS.TIMESTAMP, fields.timestamp],
    [TAGS.TOTAL_WITH_VAT, fields.totalWithVat],
    [TAGS.VAT_AMOUNT, fields.vatAmount],
  ].map(([tag, value]) => {
    const valueBytes = Buffer.from(value, "utf8");
    return Buffer.concat([Buffer.from([tag, valueBytes.length]), valueBytes]);
  });
  return Buffer.concat(records).toString("base64");
}

test("generates the exact TLV Base64 payload for the ZATCA sample fields", () => {
  const payload = generateInvoiceQr(sample);
  assert.equal(
    payload,
    expectedPayload({
      sellerName: "Bobs Records",
      vatNumber: "310122393500003",
      timestamp: "2022-04-25T15:30:00Z",
      totalWithVat: "1000.00",
      vatAmount: "150.00",
    })
  );
});

test("payload starts with tag 1 and the seller-name byte length", () => {
  const bytes = Buffer.from(generateInvoiceQr(sample), "base64");
  assert.equal(bytes[0], 1);
  assert.equal(bytes[1], Buffer.byteLength("Bobs Records", "utf8"));
});

test("round-trips Arabic seller names using UTF-8 byte lengths", () => {
  const payload = generateInvoiceQr({
    sellerName: "شركة المثال للتجارة",
    vatNumber: "300123456700003",
    timestamp: new Date("2026-01-15T10:30:00Z"),
    totalWithVat: "1150",
    vatAmount: "150.00",
  });
  assert.deepEqual(decodeInvoiceQr(payload), {
    sellerName: "شركة المثال للتجارة",
    vatNumber: "300123456700003",
    timestamp: "2026-01-15T10:30:00Z",
    totalWithVat: "1150.00",
    vatAmount: "150.00",
  });
});

test("normalizes amounts to two decimals and timestamps to UTC seconds", () => {
  assert.deepEqual(
    validateInvoice({
      sellerName: "  Example Co  ",
      vatNumber: "310122393500003",
      timestamp: "2026-01-15T13:30:00+03:00",
      totalWithVat: 99.9,
      vatAmount: 13.03,
    }),
    {
      sellerName: "Example Co",
      vatNumber: "310122393500003",
      timestamp: "2026-01-15T10:30:00Z",
      totalWithVat: "99.90",
      vatAmount: "13.03",
    }
  );
});

test("accepts a zero-VAT invoice", () => {
  const payload = generateInvoiceQr({ ...sample, totalWithVat: 0, vatAmount: 0 });
  assert.equal(decodeInvoiceQr(payload).totalWithVat, "0.00");
});

test("rejects invalid VAT numbers", () => {
  for (const vatNumber of ["123", "3101223935000030", "31012239350000A", ""]) {
    assert.throws(() => generateInvoiceQr({ ...sample, vatNumber }), /vatNumber/);
  }
});

test("rejects empty seller names and invalid timestamps", () => {
  assert.throws(() => generateInvoiceQr({ ...sample, sellerName: "  " }), /sellerName/);
  assert.throws(() => generateInvoiceQr({ ...sample, timestamp: "not-a-date" }), /timestamp/);
  assert.throws(() => generateInvoiceQr({ ...sample, timestamp: undefined }), /timestamp/);
});

test("rejects negative amounts and VAT above the total", () => {
  assert.throws(() => generateInvoiceQr({ ...sample, totalWithVat: -1 }), /totalWithVat/);
  assert.throws(() => generateInvoiceQr({ ...sample, vatAmount: -0.01 }), /vatAmount/);
  assert.throws(
    () => generateInvoiceQr({ ...sample, totalWithVat: 100, vatAmount: 100.01 }),
    /must not exceed/
  );
  assert.throws(() => generateInvoiceQr({ ...sample, vatAmount: "abc" }), /vatAmount/);
});

test("rejects seller names longer than the 255-byte TLV limit", () => {
  assert.throws(
    () => generateInvoiceQr({ ...sample, sellerName: "ش".repeat(200) }),
    /255/
  );
});

test("decode rejects malformed payloads", () => {
  assert.throws(() => decodeInvoiceQr("!!!"), /Base64/);
  assert.throws(() => decodeInvoiceQr("AQ=="), /Truncated|Missing/);
  // Only tag 1 present: remaining required tags are missing.
  const onlyName = Buffer.concat([
    Buffer.from([1, 3]),
    Buffer.from("abc", "utf8"),
  ]).toString("base64");
  assert.throws(() => decodeInvoiceQr(onlyName), /Missing required TLV tag 2/);
});
