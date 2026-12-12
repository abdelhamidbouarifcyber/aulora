/** Génère un code de session à six chiffres (100000–999999). Le premier chiffre n'est jamais 0. */
export function generateSessionCode(random: () => number = secureRandom): string {
  const n = 100000 + Math.floor(random() * 900000);
  return String(Math.min(999999, Math.max(100000, n)));
}

export function isValidSessionCode(code: string): boolean {
  return /^[1-9]\d{5}$/.test(code);
}

/** Nettoie une saisie : garde seulement les chiffres (espaces et tirets tolérés). */
export function normalizeCode(input: string): string {
  return input.replace(/\D/g, "").slice(0, 6);
}

/** Affichage lisible « 482 915 ». */
export function formatCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

/**
 * Trouve un code libre. `isTaken` interroge la base ; on abandonne après `maxAttempts` collisions.
 */
export async function findFreeCode(
  isTaken: (code: string) => Promise<boolean>,
  random: () => number = secureRandom,
  maxAttempts = 12,
): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const code = generateSessionCode(random);
    if (!(await isTaken(code))) return code;
  }
  throw new Error("CODE_EXHAUSTED");
}

export function secureRandom(): number {
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0] / 2 ** 32;
  }
  return Math.random();
}

export function randomId(len = 12): string {
  const alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(secureRandom() * alphabet.length)];
  return out;
}
