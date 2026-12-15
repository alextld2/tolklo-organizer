// src/utils/auth.ts
import crypto from 'node:crypto';

const JWT_SECRET = import.meta.env.JWT_SECRET || process.env.JWT_SECRET;

if (!JWT_SECRET && !import.meta.env.DEV) {
  throw new Error('⛔ JWT_SECRET no está configurado. La aplicación no puede iniciarse en producción sin esta variable de entorno.');
}

const SECRET = JWT_SECRET || 'dev-secret-local-no-usar-en-produccion';
const MASTER_KEY = crypto.createHash('sha256').update(SECRET).digest();

/**
 * Genera un token de sesión cifrado y autenticado con AES-256-GCM (AEAD)
 */
export function createSessionToken(user: { email: string; name: string; picture: string }): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_KEY, iv);

  const payload = JSON.stringify({ user, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
  let encrypted = cipher.update(payload, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return `v3:${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Descifra el token de sesión de la cookie y comprueba su integridad autenticada y expiración
 */
export function verifySessionToken(token: string): { email: string; name: string; picture: string } | null {
  try {
    const parts = token.split(':');

    if (parts.length === 4 && parts[0] === 'v3') {
      const iv = Buffer.from(parts[1], 'hex');
      const authTag = Buffer.from(parts[2], 'hex');
      const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_KEY, iv);
      decipher.setAuthTag(authTag);
      let decrypted = decipher.update(parts[3], 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      const parsed = JSON.parse(decrypted);
      if (!parsed.exp || parsed.exp < Date.now()) return null;
      return parsed.user || null;
    }

    // Compatibilidad transitoria para sesiones activas v2
    if (parts.length === 3 && parts[0] === 'v2') {
      const iv = Buffer.from(parts[1], 'hex');
      const decipher = crypto.createDecipheriv('aes-256-cbc', MASTER_KEY, iv);
      let decrypted = decipher.update(parts[2], 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      const parsed = JSON.parse(decrypted);
      if (!parsed.exp || parsed.exp < Date.now()) return null;
      return parsed.user || null;
    }

    return null;
  } catch {
    return null;
  }
}
