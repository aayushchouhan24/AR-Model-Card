import { createHmac } from 'node:crypto';

/** ImageKit client-upload signature: HMAC-SHA1(token + expire) keyed with the private key, hex. */
export function signUpload(privateKey: string, token: string, expire: number): string {
  return createHmac('sha1', privateKey).update(token + expire).digest('hex');
}
