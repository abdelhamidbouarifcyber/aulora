import { describe, expect, it } from "vitest";
import { findFreeCode, formatCode, generateSessionCode, isValidSessionCode, normalizeCode } from "@/lib/code";

describe("Code de session", () => {
  it("génère toujours 6 chiffres sans zéro initial", () => {
    for (let i = 0; i < 2000; i++) {
      const c = generateSessionCode();
      expect(c).toMatch(/^[1-9]\d{5}$/);
    }
  });

  it("couvre les bornes 100000 et 999999", () => {
    expect(generateSessionCode(() => 0)).toBe("100000");
    expect(generateSessionCode(() => 0.9999999)).toBe("999999");
  });

  it("valide et nettoie les saisies", () => {
    expect(isValidSessionCode("482915")).toBe(true);
    expect(isValidSessionCode("082915")).toBe(false);
    expect(isValidSessionCode("48291")).toBe(false);
    expect(isValidSessionCode("48a915")).toBe(false);
    expect(normalizeCode(" 482 915 ")).toBe("482915");
    expect(normalizeCode("482-9156")).toBe("482915");
    expect(formatCode("482915")).toBe("482 915");
  });

  it("réessaie quand un code est déjà pris", async () => {
    const taken = new Set(["100000", "550000"]);
    const seq = [0, 0.5, 0.25];
    let i = 0;
    const code = await findFreeCode(async (c) => taken.has(c), () => seq[i++]);
    expect(code).toBe("325000");
  });

  it("abandonne après trop de collisions", async () => {
    await expect(findFreeCode(async () => true, () => 0, 5)).rejects.toThrow("CODE_EXHAUSTED");
  });
});
