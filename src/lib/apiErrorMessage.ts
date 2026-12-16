export const SALE_SAVE_ERROR_FALLBACK =
  "Não foi possível salvar. Verifique os campos preenchidos e tente novamente.";

const DOCUMENT_MESSAGE = "Informe o CPF/documento do cliente.";
const NAME_MESSAGE = "Informe o nome do cliente.";
const PHONE_MESSAGE = "Verifique o telefone do cliente.";
const SOLD_AT_MESSAGE = "Informe a data da venda.";

/** Fastify/AJV text and internal field names that must not reach a toast. */
function isTechnicalApiError(text: string): boolean {
  return /body\/|must NOT have fewer than|must match|\bmust be\b|Ciphertext|FST_ERR_/i.test(text);
}

function fieldMessage(text: string): string | null {
  if (/documentCiphertext/i.test(text)) return DOCUMENT_MESSAGE;
  if (/nameCiphertext/i.test(text)) return NAME_MESSAGE;
  if (/\btelefone\b/i.test(text) && isTechnicalApiError(text)) return PHONE_MESSAGE;
  if (/\bsoldAt\b/i.test(text) && isTechnicalApiError(text)) return SOLD_AT_MESSAGE;
  return null;
}

/**
 * Turns a raw API or schema error into a sentence the seller can act on.
 * A message that is already plain language is returned as it is.
 */
export function friendlyApiErrorMessage(
  raw: string,
  fallback = SALE_SAVE_ERROR_FALLBACK,
  context = "",
): string {
  const visible = raw.trim();
  const text = `${context} ${visible}`.trim();
  if (!text) return fallback;

  const mapped = fieldMessage(text);
  if (mapped) return mapped;
  if (isTechnicalApiError(text)) return fallback;
  return visible || fallback;
}
