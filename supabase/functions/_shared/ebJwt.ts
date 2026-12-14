// Firma del token (JWT RS256) que exige la API de Enable Banking.
// Solo usa WebCrypto, así que funciona igual en Deno (servidor) y en Node (tests).

const b64urlBytes = (bytes: Uint8Array): string => {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64urlJson = (obj: unknown): string => b64urlBytes(new TextEncoder().encode(JSON.stringify(obj)));

const base64ToBytes = (b64: string): Uint8Array => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

// ── DER mínimo para envolver una clave PKCS#1 ("BEGIN RSA PRIVATE KEY") en PKCS#8 ──
const derLen = (n: number): number[] => {
  if (n < 0x80) return [n];
  const bytes: number[] = [];
  while (n > 0) { bytes.unshift(n & 0xff); n >>= 8; }
  return [0x80 | bytes.length, ...bytes];
};
const der = (tag: number, content: Uint8Array): Uint8Array => {
  const len = derLen(content.length);
  const out = new Uint8Array(1 + len.length + content.length);
  out[0] = tag; out.set(len, 1); out.set(content, 1 + len.length);
  return out;
};
const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const pkcs1ToPkcs8 = (pkcs1: Uint8Array): Uint8Array => {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  // AlgorithmIdentifier { rsaEncryption (1.2.840.113549.1.1.1), NULL }
  const algId = new Uint8Array([0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  return der(0x30, concat(version, algId, der(0x04, pkcs1)));
};

/**
 * Acepta la clave tal cual se pega en un secreto: con o sin saltos de línea,
 * en formato PKCS#8 ("BEGIN PRIVATE KEY") o PKCS#1 ("BEGIN RSA PRIVATE KEY").
 */
export const importarClavePrivada = async (pem: string): Promise<CryptoKey> => {
  const esPkcs1 = /BEGIN RSA PRIVATE KEY/.test(pem);
  const cuerpo = pem
    .replace(/\\n/g, '\n')
    .replace(/-----(BEGIN|END)[^-]+-----/g, '')
    .replace(/[^A-Za-z0-9+/=]/g, '');
  if (!cuerpo) throw new Error('La clave privada está vacía o no tiene formato PEM');
  let bytes = base64ToBytes(cuerpo);
  if (esPkcs1) bytes = pkcs1ToPkcs8(bytes);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return crypto.subtle.importKey(
    'pkcs8',
    buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
};

/** Token firmado para la API (vida por defecto: 1 hora; máximo permitido 24 h). */
export const firmarToken = async (
  appId: string,
  clave: CryptoKey,
  ahoraSeg = Math.floor(Date.now() / 1000),
  vidaSeg = 3600,
): Promise<string> => {
  const header = { typ: 'JWT', alg: 'RS256', kid: appId };
  const payload = { iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: ahoraSeg, exp: ahoraSeg + vidaSeg };
  const entrada = `${b64urlJson(header)}.${b64urlJson(payload)}`;
  const firma = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', clave, new TextEncoder().encode(entrada));
  return `${entrada}.${b64urlBytes(new Uint8Array(firma))}`;
};
