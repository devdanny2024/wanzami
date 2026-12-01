import crypto from "node:crypto";
const key = () => {
  const encoded = process.env.CREATOR_DOCUMENT_KEY;
  const value = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  if (value.length !== 32) throw new Error("Creator document encryption is not configured");
  return value;
};
export function encryptCreatorDocument(body: Buffer) {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), nonce);
  const encrypted = Buffer.concat([cipher.update(body), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]);
}
export function decryptCreatorDocument(body: Buffer) {
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), body.subarray(0, 12));
  decipher.setAuthTag(body.subarray(12, 28));
  return Buffer.concat([decipher.update(body.subarray(28)), decipher.final()]);
}
