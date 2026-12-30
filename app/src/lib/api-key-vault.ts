import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { readSecretEnv } from "./runtime-config";

// Chaves de API guardadas no banco (do cliente no teste e da API oficial no admin):
// sempre cifradas com AES-256-GCM; a tela só recebe a prévia.
const ENCRYPTION_SECRET_ENV = "CORTEX_BYOK_ENCRYPTION_SECRET";

export function encryptApiKey(apiKey: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(apiKey, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(":");
}

export function decryptApiKey(payload: string) {
  const [ivValue, tagValue, encryptedValue] = payload.split(":");
  if (!ivValue || !tagValue || !encryptedValue) {
    throw new Error("invalid_byok_ciphertext");
  }
  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encryptedValue, "base64url")), decipher.final()]).toString("utf8");
}

function getEncryptionKey() {
  const secret = readSecretEnv(ENCRYPTION_SECRET_ENV);
  if (!secret || secret.length < 32) {
    throw new Error(`${ENCRYPTION_SECRET_ENV}_missing_or_too_short`);
  }
  return createHash("sha256").update(secret).digest();
}

export function previewApiKey(apiKey: string) {
  const normalized = apiKey.trim();
  if (normalized.length <= 10) return "••••";
  return `${normalized.slice(0, 4)}…${normalized.slice(-4)}`;
}
