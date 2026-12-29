import { generateInvoiceQr, decodeInvoiceQr } from "../src/index.js";

// 1) Generate the payload you embed in the printed QR code.
const payload = generateInvoiceQr({
  sellerName: "شركة المثال للتجارة",
  vatNumber: "300123456700003",
  timestamp: new Date(),
  totalWithVat: 1150,
  vatAmount: 150,
});

console.log("QR payload (Base64 TLV):");
console.log(payload);

// 2) Verify it by decoding it back before printing.
console.log("\nDecoded fields:");
console.log(decodeInvoiceQr(payload));

// Render `payload` as a QR image with any QR library you already use,
// for example:  QRCode.toDataURL(payload)
