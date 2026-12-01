import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { approvalSchema } from "./creatorFilmReview.js";
import { encryptCreatorDocument, decryptCreatorDocument } from "./creatorDocuments.js";
const valid = { languages: ["yoruba"], genres: ["thriller"], collections: ["new-voices"], rightsVerified: true };
test("film approval requires verified rights and all three valid category dimensions", () => {
  assert.equal(approvalSchema.safeParse(valid).success, true);
  for (const patch of [{ languages: [] }, { genres: [] }, { collections: [] }, { rightsVerified: false }, { languages: ["unknown"] }, { genres: ["Sci-Fi"] }, { collections: ["invented"] }, { linkedTitleId: "1" }]) assert.equal(approvalSchema.safeParse({ ...valid, ...patch }).success, false);
});
test("Film KYC documents are encrypted, authenticated and fail closed without a key", () => {
  const old = process.env.CREATOR_DOCUMENT_KEY;
  try {
    process.env.CREATOR_DOCUMENT_KEY = randomBytes(32).toString("base64");
    const body = Buffer.from("confidential-film-rights-evidence");
    const encrypted = encryptCreatorDocument(body);
    assert.equal(encrypted.includes(body), false);
    assert.deepEqual(decryptCreatorDocument(encrypted), body);
    encrypted[encrypted.length - 1] ^= 1;
    assert.throws(() => decryptCreatorDocument(encrypted));
    delete process.env.CREATOR_DOCUMENT_KEY;
    assert.throws(() => encryptCreatorDocument(body));
  } finally { if (old) process.env.CREATOR_DOCUMENT_KEY = old; else delete process.env.CREATOR_DOCUMENT_KEY; }
});
