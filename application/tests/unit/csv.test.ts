import { describe, expect, it } from "vitest";
import { slugify, toCSV } from "@/lib/csv";
import { friendlyError } from "@/lib/errors";

describe("Export CSV", () => {
  it("produit un CSV lisible par Excel en français", () => {
    const csv = toCSV(["Étudiant", "Note"], [["Sara Benali", 15.5], ["Omar; K", null]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain("Étudiant;Note");
    expect(csv).toContain("Sara Benali;15,5");
    expect(csv).toContain('"Omar; K";');
  });
  it("neutralise les formules malveillantes", () => {
    expect(toCSV(["Nom"], [["=HYPERLINK(\"x\")"]])).toContain("'=HYPERLINK");
  });
  it("crée des noms de fichiers propres", () => {
    expect(slugify("Révision : La Révolution française !")).toBe("revision-la-revolution-francaise");
  });
});

describe("Messages d'erreur", () => {
  it("traduit les erreurs Firebase en français simple", () => {
    expect(friendlyError({ code: "auth/invalid-credential" })).toBe("E-mail ou mot de passe incorrect.");
    expect(friendlyError({ code: "permission-denied" })).toMatch(/autorisation/);
    expect(friendlyError({ code: "inconnu" })).toBe("Une erreur est survenue. Réessayez.");
    expect(friendlyError(new Error("INVALID_CODE"))).toMatch(/aucune session/);
  });
});
