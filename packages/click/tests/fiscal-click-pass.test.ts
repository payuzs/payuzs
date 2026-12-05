import { PayuzsError } from "@payuzs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ClickClient, isClickSuccess } from "../src/client.js";
import type { ClickFiscalItem } from "../src/fiscal-types.js";

const config = {
  serviceId: "12345",
  merchantId: "67890",
  secretKey: "secret_test_key",
  merchantUserId: "99999",
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const fiscalItem: ClickFiscalItem = {
  Name: "Pomidor (kg)",
  SPIC: "00702001001000001",
  PackageCode: "123456",
  Price: 1010000,
  Amount: 2,
  VAT: 150000,
  VATPercent: 15,
  CommissionInfo: { TIN: "123456789" },
};

describe("ClickClient fiscalization and CLICK Pass", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn<typeof globalThis.fetch>();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("fiscalization", () => {
    it("submits items with default received amounts", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ error_code: 0, error_note: "Success" }),
      );

      await client.submitFiscalItems({ paymentId: 987654321, items: [fiscalItem] });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/payment/ofd_data/submit_items"),
        expect.objectContaining({
          body: JSON.stringify({
            service_id: 12345,
            payment_id: 987654321,
            items: [fiscalItem],
            received_ecash: 0,
            received_cash: 0,
            received_card: 0,
          }),
        }),
      );
    });

    it("refuses an empty item list", async () => {
      const client = new ClickClient(config);
      await expect(client.submitFiscalItems({ paymentId: 1, items: [] })).rejects.toThrow(
        PayuzsError,
      );
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it("copies items before awaiting auth so caller mutation cannot empty the request", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ error_code: 0, error_note: "Success" }),
      );

      const items = [fiscalItem];
      const promise = client.submitFiscalItems({ paymentId: 987654321, items });
      items.length = 0;
      await promise;

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/payment/ofd_data/submit_items"),
        expect.objectContaining({
          body: expect.stringContaining('"Name":"Pomidor (kg)"'),
        }),
      );
    });

    it("submits a QR receipt", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ error_code: 0, error_note: "Success" }),
      );

      await client.submitFiscalQrCode({ paymentId: 1, qrcode: "https://ofd.soliq.uz/epi?t=1" });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/payment/ofd_data/submit_qrcode"),
        expect.objectContaining({
          body: JSON.stringify({
            service_id: 12345,
            payment_id: 1,
            qrcode: "https://ofd.soliq.uz/epi?t=1",
          }),
        }),
      );
    });

    it("reads fiscal data in camelCase", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ paymentId: 1946296773, qrCodeURL: "https://ofd.soliq.uz/epi?t=2" }),
      );

      const result = await client.getFiscalData(1946296773);
      expect(result.qrCodeURL).toBe("https://ofd.soliq.uz/epi?t=2");
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/payment/ofd_data/12345/1946296773"),
        expect.objectContaining({ method: "GET" }),
      );
    });
  });

  describe("CLICK Pass", () => {
    it("pays and omits empty optional fields", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({
          error_code: 0,
          error_note: "Success",
          payment_id: 1234567,
          payment_status: 1,
        }),
      );

      await client.clickPassPayment({ otpData: "1234567415821", amount: 500 });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/click_pass/payment"),
        expect.objectContaining({
          body: JSON.stringify({ service_id: 12345, otp_data: "1234567415821", amount: 500 }),
        }),
      );
    });

    it("includes cashbox and transaction IDs when provided", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ error_code: 0, error_note: "Success" }),
      );

      await client.clickPassPayment({
        otpData: "otp",
        amount: 500,
        cashboxCode: "KASSA-1",
        transactionId: "tx-1",
      });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/click_pass/payment"),
        expect.objectContaining({
          body: JSON.stringify({
            service_id: 12345,
            otp_data: "otp",
            amount: 500,
            cashbox_code: "KASSA-1",
            transaction_id: "tx-1",
          }),
        }),
      );
    });

    it("confirms a payment", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ error_code: 0, error_note: "Payment confirmed" }),
      );

      await client.confirmClickPassPayment(1234567);
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/click_pass/confirm"),
        expect.objectContaining({
          body: JSON.stringify({ service_id: 12345, payment_id: 1234567 }),
        }),
      );
    });

    it("toggles service-wide confirmation mode with PUT and DELETE", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(jsonResponse({ error_code: 0, error_note: "enabled" }))
        .mockResolvedValueOnce(jsonResponse({ error_code: 0, error_note: "disabled" }));

      await client.setClickPassConfirmation(true);
      await client.setClickPassConfirmation(false);

      expect(globalThis.fetch).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining("/click_pass/confirmation/12345"),
        expect.objectContaining({ method: "PUT" }),
      );
      expect(globalThis.fetch).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("/click_pass/confirmation/12345"),
        expect.objectContaining({ method: "DELETE" }),
      );
    });
  });

  it("requires merchantUserId for every merchant call", async () => {
    const client = new ClickClient({
      serviceId: config.serviceId,
      merchantId: config.merchantId,
      secretKey: config.secretKey,
    });

    await expect(
      client.createInvoice({ amount: 1, phoneNumber: "998901234567", merchantTransId: "o" }),
    ).rejects.toThrow(PayuzsError);
    await expect(client.getInvoiceStatus(1)).rejects.toThrow(PayuzsError);
    await expect(
      client.createCardToken({ cardNumber: "8600", expireDate: "0526" }),
    ).rejects.toThrow(PayuzsError);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("returns business errors instead of throwing", async () => {
    const client = new ClickClient(config);
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      jsonResponse({ error_code: -1, error_note: "SIGN CHECK FAILED" }),
    );

    const result = await client.createInvoice({
      amount: 1000,
      phoneNumber: "998901234567",
      merchantTransId: "o",
    });

    expect(isClickSuccess(result)).toBe(false);
    expect(result.error_code).toBe(-1);
  });
});
