import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const [salt, hexKey] = storedHash.split(":");
  if (!salt || !hexKey) return false;

  const keyBuf = Buffer.from(hexKey, "hex");
  const derived = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  if (keyBuf.length !== derived.length) return false;

  return timingSafeEqual(keyBuf, derived);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
