import { describe, expect, it } from "vitest";
import { clientsForSaleEdit, isFilledPhoneValid } from "./customerPhone";

describe("sale edit phone", () => {
  it("accepts an empty phone and a complete one", () => {
    expect(isFilledPhoneValid("")).toBe(false);
    expect(isFilledPhoneValid("11988880000")).toBe(true);
    expect(isFilledPhoneValid("+39 333 123 4567")).toBe(true);
    expect(isFilledPhoneValid("123")).toBe(false);

    const result = clientsForSaleEdit([
      { name: "Ana", document: "", telefone: "", email: "" },
      { name: "  ", telefone: "" },
    ]);

    expect(result).toEqual({
      ok: true,
      clients: [{
        nameCiphertext: "Ana",
        documentCiphertext: "",
        telefone: null,
      }],
    });
  });

  it("blocks a filled phone that is not a complete number", () => {
    expect(clientsForSaleEdit([{ name: "Ana", telefone: "1198888" }])).toEqual({ ok: false });
  });
});