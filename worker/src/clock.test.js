import assert from "node:assert/strict";
import test from "node:test";
import { classifyFace, matchFace, publicEmployee, punchCooldownActive, suggestedAction } from "./clock.js";
import { hashSecret, issueFaceTicket, verifyFaceTicket, verifySecret } from "./crypto.js";

test("a later tap offers clock-out only after a clock-in", () => {
  assert.equal(suggestedAction(null), "CLOCK_IN");
  assert.equal(suggestedAction("CLOCK_OUT"), "CLOCK_IN");
  assert.equal(suggestedAction("CLOCK_IN"), "CLOCK_OUT");
});

test("a punch stays locked for a short cooldown so a face cannot reverse itself", () => {
  const now = Date.parse("2026-12-29T10:02:46.105Z");
  assert.equal(punchCooldownActive("2026-12-29T10:02:36.712Z", now), true);
  assert.equal(punchCooldownActive("2026-12-29T10:01:00.000Z", now), false);
  assert.equal(punchCooldownActive(null, now), false);
});

test("a face matches its own template and rejects a different one", () => {
  const james = Array.from({ length: 128 }, (_, index) => (index % 2 === 0 ? 0.1 : -0.1));
  const other = james.map((value) => value * -1);
  assert.equal(matchFace(james, [{ employeeId: "james", descriptor: james }]), "james");
  assert.equal(matchFace(other, [{ employeeId: "james", descriptor: james }]), null);
  assert.equal(matchFace(james, [
    { employeeId: "james", descriptor: james },
    { employeeId: "james", descriptor: james.map((value, index) => value + (index === 0 ? 0.002 : 0)) },
  ]), "james");
  assert.equal(matchFace(james, [
    { employeeId: "james", descriptor: james },
    { employeeId: "sarah", descriptor: james.map((value, index) => value + (index === 0 ? 0.002 : 0)) },
  ]), null);
  const samePersonOnPhone = james.map((value, index) => value + (index === 0 ? 0.2 : 0));
  assert.equal(matchFace(samePersonOnPhone, [{ employeeId: "james", descriptor: james }]), "james");
  const farImpostor = james.map((value, index) => value + (index === 0 ? 0.62 : 0));
  assert.equal(matchFace(farImpostor, [{ employeeId: "james", descriptor: james }]), null);
});

test("classifyFace marks close twins as low confidence instead of a match", () => {
  const james = Array.from({ length: 128 }, (_, index) => (index % 2 === 0 ? 0.12 : -0.08));
  const nearTwin = james.map((value, index) => value + (index === 0 ? 0.05 : 0));
  const verdict = classifyFace(james, [
    { employeeId: "james", descriptor: james },
    { employeeId: "jordan", descriptor: nearTwin },
  ]);
  assert.equal(verdict.status, "low_confidence");
  assert.equal(verdict.employeeId, null);
});

test("classifyFace allows a slightly looser threshold when only one employee is enrolled", () => {
  const only = Array.from({ length: 128 }, (_, index) => index * 0.001);
  const probe = only.map((value, index) => value + (index === 0 ? 0.48 : 0));
  const alone = classifyFace(probe, [{ employeeId: "only", descriptor: only }]);
  assert.equal(alone.status, "match");
  assert.equal(alone.employeeId, "only");
});

test("publicEmployee reports face from templates flag, not dead face_object_key", () => {
  const row = { id: "1", first_name: "Ada", last_name: "Lovelace", role_title: "Engineer", pin_hash: null, nfc_hash: null, face_object_key: null };
  assert.equal(publicEmployee(row).methods.face, false);
  assert.equal(publicEmployee(row, { hasFace: true }).methods.face, true);
});

test("face tickets verify within window and reject tampering", async () => {
  const secret = "test-session-secret";
  const ticket = await issueFaceTicket(secret, {
    employeeId: "emp-1",
    stationId: "st-1",
    companyId: "co-1",
    distance: 0.21,
  });
  const claims = await verifyFaceTicket(secret, ticket);
  assert.equal(claims.employeeId, "emp-1");
  assert.equal(claims.stationId, "st-1");
  assert.equal(claims.companyId, "co-1");
  assert.equal(await verifyFaceTicket("other-secret", ticket), null);
  assert.equal(await verifyFaceTicket(secret, `${ticket}x`), null);
});

test("pin hashes verify the same secret and reject another", async () => {
  const stored = await hashSecret("2401", "james-salt");
  assert.equal(await verifySecret("2401", stored), true);
  assert.equal(await verifySecret("9999", stored), false);
  assert.equal(stored.includes("2401"), false);
});
