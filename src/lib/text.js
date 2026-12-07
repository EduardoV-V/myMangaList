/** Minúsculas e sem acentos, para busca ("Silêncio" encontra "silencio"). */
export const normalizeText = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
