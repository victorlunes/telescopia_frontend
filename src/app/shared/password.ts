export interface PasswordRule {
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  { label: '8+ caracteres', test: (password) => password.length >= 8 },
  { label: 'Letra maiúscula', test: (password) => /\p{Lu}/u.test(password) },
  { label: 'Letra minúscula', test: (password) => /\p{Ll}/u.test(password) },
  { label: 'Número', test: (password) => /\d/.test(password) },
  { label: 'Símbolo (! @ #)', test: (password) => /[^\p{L}\d\s]/u.test(password) },
];

export function isStrong(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}

const ITERATIONS = 210_000;

/** Even in this local simulation the password itself is never stored, only its hash. */
export async function hashPassword(password: string, salt: string): Promise<string> {
  const encode = (text: string) => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encode(salt), iterations: ITERATIONS },
    key,
    256,
  );
  return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
