// @vitest-environment node
// Entorno node: WebCrypto y ArrayBuffer del mismo "mundo", igual que en Deno (servidor).
// En jsdom, según la versión de Node, importKey rechaza los bytes por venir de otro realm.
import { describe, it, expect } from 'vitest';
import { generateKeyPairSync, createVerify, webcrypto } from 'node:crypto';

if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
import { importarClavePrivada, firmarToken } from '../../supabase/functions/_shared/ebJwt';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pkcs8 = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const pkcs1 = privateKey.export({ type: 'pkcs1', format: 'pem' }).toString();

const verificar = (token: string) => {
  const [h, p, s] = token.split('.');
  const v = createVerify('RSA-SHA256'); v.update(`${h}.${p}`);
  return v.verify(publicKey, Buffer.from(s, 'base64url'));
};
const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString());

describe('ebJwt', () => {
  it('firma un token válido con clave PKCS#8 y los claims que pide la API', async () => {
    const token = await firmarToken('app-123', await importarClavePrivada(pkcs8), 1_000_000, 3600);
    const [h, p] = token.split('.');
    expect(decode(h)).toEqual({ typ: 'JWT', alg: 'RS256', kid: 'app-123' });
    expect(decode(p)).toEqual({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: 1_000_000, exp: 1_003_600 });
    expect(verificar(token)).toBe(true);
  });

  it('acepta PKCS#1 y claves pegadas sin saltos de línea o con \\n literales', async () => {
    expect(verificar(await firmarToken('a', await importarClavePrivada(pkcs1)))).toBe(true);
    expect(verificar(await firmarToken('a', await importarClavePrivada(pkcs8.replace(/\n/g, ' '))))).toBe(true);
    expect(verificar(await firmarToken('a', await importarClavePrivada(pkcs8.replace(/\n/g, '\\n'))))).toBe(true);
  });

  it('falla con un mensaje claro si la clave está vacía', async () => {
    await expect(importarClavePrivada('')).rejects.toThrow(/vacía/);
  });
});
