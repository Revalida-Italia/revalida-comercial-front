import { describe, expect, it } from "vitest";
import { SALE_SAVE_ERROR_FALLBACK, friendlyApiErrorMessage } from "./apiErrorMessage";

describe("friendly API error message", () => {
  it("hides the exact document schema error", () => {
    expect(friendlyApiErrorMessage(
      "body/clients/0/documentCiphertext must NOT have fewer than 1 characters",
    )).toBe("Informe o CPF/documento do cliente.");
  });

  it("names the client field the schema rejected", () => {
    expect(friendlyApiErrorMessage(
      "body/clients/0/nameCiphertext must NOT have fewer than 1 characters",
    )).toBe("Informe o nome do cliente.");
    expect(friendlyApiErrorMessage(
      "must be string",
      SALE_SAVE_ERROR_FALLBACK,
      "body/clients/0/telefone",
    )).toBe("Verifique o telefone do cliente.");
  });

  it("explains a schema error about the sale date", () => {
    expect(friendlyApiErrorMessage("body/soldAt must match format \"date\"")).toBe("Informe a data da venda.");
    expect(friendlyApiErrorMessage("body/soldAt must be string")).toBe("Informe a data da venda.");
  });

  it("replaces a schema error that does not name a client field", () => {
    expect(friendlyApiErrorMessage("body/payments/0/amount must be number")).toBe(SALE_SAVE_ERROR_FALLBACK);
    expect(friendlyApiErrorMessage("body/clients/0/email must match format \"email\"")).toBe(SALE_SAVE_ERROR_FALLBACK);
    expect(friendlyApiErrorMessage("")).toBe(SALE_SAVE_ERROR_FALLBACK);
  });

  it("keeps a message that is already plain language", () => {
    expect(friendlyApiErrorMessage("Telefone inválido.")).toBe("Telefone inválido.");
    expect(friendlyApiErrorMessage("Falha de rede.")).toBe("Falha de rede.");
    expect(friendlyApiErrorMessage("Verifique o telefone do cliente.")).toBe("Verifique o telefone do cliente.");
  });
});
