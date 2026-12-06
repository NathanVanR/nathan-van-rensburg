// Opens the published script. The site and its repository are public, so script.json
// holds only ciphertext: AES-GCM with a key derived from the passphrase (PBKDF2-SHA256).
// The writer is the youtube-edit skill's teleprompter.mjs; keep the two formats in step.

const bytes = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

export const isEnvelope = (value) =>
  Boolean(value && value.v === 1 && value.updated && value.salt && value.iv && value.data && value.iterations);

export async function openScript(envelope, passphrase) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(envelope.salt), iterations: envelope.iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(envelope.iv) }, key, bytes(envelope.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

// null when nothing has been published, or when offline.
export async function fetchPublished() {
  try {
    const response = await fetch('./script.json', { cache: 'no-store' });
    if (!response.ok) return null;
    const value = await response.json();
    return isEnvelope(value) ? value : null;
  } catch {
    return null;
  }
}
