import { PayuzsError } from "@payuzs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ClickClient } from "../src/client.js";

const config = {
  serviceId: "12345",
  merchantId: "67890",
  secretKey: "secret_test_key",
  merchantUserId: "99999",
};

const AUTH_PATTERN = /^99999:[0-9a-f]{40}:[0-9]+$/u;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("ClickClient merchant API", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn<typeof globalThis.fetch>();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("invoices", () => {
    it("creates an invoice with service_id from config and a signed Auth header", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ error_code: 0, error_note: "Success", invoice_id: 1234567 }),
      );

      const result = await client.createInvoice({
        amount: 10000,
        phoneNumber: "998901234567",
        merchantTransId: "order_123",
      });

      expect(result.invoice_id).toBe(1234567);
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/invoice/create"),
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            service_id: 12345,
            amount: 10000,
            phone_number: "998901234567",
            merchant_trans_id: "order_123",
          }),
          headers: expect.objectContaining({ Auth: expect.stringMatching(AUTH_PATTERN) }),
        }),
      );
    });

    it("reads invoice status and preserves raw status codes", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({
          error_code: 0,
          error_note: "Success",
          invoice_status: -99,
          invoice_status_note: "Deleted",
        }),
      );

      const result = await client.getInvoiceStatus(1234567);
      expect(result.invoice_status).toBe(-99);
      expect(result.invoice_status_note).toBe("Deleted");
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/invoice/status/12345/1234567"),
        expect.objectContaining({ method: "GET" }),
      );
    });

    it("rejects a non-positive amount before calling Click", async () => {
      const client = new ClickClient(config);
      await expect(
        client.createInvoice({ amount: 0, phoneNumber: "998901234567", merchantTransId: "o" }),
      ).rejects.toThrow(PayuzsError);
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });
  });

  describe("card tokens", () => {
    it("creates a token with Auth and sends card data only in the body", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({
          error_code: 0,
          error_note: "",
          card_token: "3B1DF3F1-7358-407C-B57F-0F6351310803",
          phone_number: "+998*******97",
          temporary: true,
        }),
      );

      const result = await client.createCardToken({
        cardNumber: "8600123412341234",
        expireDate: "0526",
        temporary: true,
      });

      expect(result.card_token).toContain("3B1DF3F1");
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/card_token/request"),
        expect.objectContaining({
          headers: expect.objectContaining({ Auth: expect.stringMatching(AUTH_PATTERN) }),
          body: JSON.stringify({
            service_id: 12345,
            card_number: "8600123412341234",
            expire_date: "0526",
            temporary: 1,
          }),
        }),
      );
    });

    it("verifies a token with a numeric SMS code", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ error_code: 0, error_note: "Success", card_number: "8600 55** **** 3244" }),
      );

      await client.verifyCardToken({ cardToken: "token-1", smsCode: "123456" });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/card_token/verify"),
        expect.objectContaining({
          body: JSON.stringify({
            service_id: 12345,
            card_token: "token-1",
            sms_code: 123456,
          }),
        }),
      );
    });

    it("charges a token", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({
          error_code: 0,
          error_note: "Success",
          payment_id: 598761234,
          payment_status: 1,
        }),
      );

      const result = await client.payWithCardToken({
        cardToken: "token-1",
        amount: 10000,
        transactionParameter: "order_123",
      });

      expect(result.payment_status).toBe(1);
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/card_token/payment"),
        expect.objectContaining({
          body: JSON.stringify({
            service_id: 12345,
            card_token: "token-1",
            amount: 10000,
            transaction_parameter: "order_123",
          }),
        }),
      );
    });

    it("deletes a token with an escaped path segment", async () => {
      const client = new ClickClient(config);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ error_code: 0, error_note: "Success" }),
      );

      await client.deleteCardToken("token/with space");

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/card_token/12345/token%2Fwith%20space"),
        expect.objectContaining({ method: "DELETE" }),
      );
    });
  });
});
