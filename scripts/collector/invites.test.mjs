import test from "node:test";
import assert from "node:assert/strict";
import { inviteLink, inviteState, newInviteCode, validPassword } from "../../src/lib/invites.js";

test("código de convite: 20 caracteres sem letras ambíguas e diferente a cada vez", () => {
  const a = newInviteCode(() => Uint8Array.from({ length: 20 }, (_, i) => i * 13));
  assert.match(a, /^[a-km-z2-9]{20}$/);
  assert.notEqual(newInviteCode(), newInviteCode());
});

test("estado do convite: aberto, usado, expirado, inexistente", () => {
  const now = 1_000_000;
  assert.equal(inviteState({ status: "open", expiresAt: now + 1 }, now), "open");
  assert.equal(inviteState({ status: "open", expiresAt: now }, now), "expired");
  assert.equal(inviteState({ status: "used", expiresAt: now + 99 }, now), "used");
  assert.equal(inviteState(null, now), "missing");
});

test("link do convite e senha mínima", () => {
  assert.equal(inviteLink("abc", "https://x.github.io/app/"), "https://x.github.io/app/#/cadastro/abc");
  assert.equal(validPassword("1234567"), false);
  assert.equal(validPassword("12345678"), true);
});
