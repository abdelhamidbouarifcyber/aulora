import type { NextConfig } from "next";

// Aulora est une application majoritairement côté client (Firebase SDK).
// Les Cache Components ne sont pas nécessaires : aucune donnée n'est lue côté serveur.
const nextConfig: NextConfig = {
  // Dossier de build séparé pour les tests de bout en bout (mode démo), sans écraser le build normal.
  distDir: process.env.AULORA_DIST_DIR || ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
