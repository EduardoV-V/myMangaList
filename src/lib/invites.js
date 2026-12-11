// Convites de cadastro (funções puras). O código é o id do documento invites/{código}.
export const INVITE_DAYS = 7;
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // sem letras e números parecidos (l, o, 0, 1)

/** 20 caracteres aleatórios (~100 bits): impossível de adivinhar. */
export function newInviteCode(random = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  return Array.from(random(20), (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** "open" | "used" | "expired". `expiresAt` e `now` em milissegundos. */
export function inviteState(invite, now = Date.now()) {
  if (!invite) return "missing";
  if (invite.status === "used") return "used";
  return invite.expiresAt != null && invite.expiresAt <= now ? "expired" : "open";
}

export const INVITE_PROBLEMS = {
  missing: "Este convite não existe.",
  used: "Este convite já foi usado.",
  expired: "Este convite expirou. Peça um novo.",
};

export const inviteLink = (code, base = `${window.location.origin}${window.location.pathname}`) => `${base}#/cadastro/${code}`;

export const MIN_PASSWORD = 8;
export const validPassword = (p) => String(p ?? "").length >= MIN_PASSWORD;
