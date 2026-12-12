import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aulora",
    short_name: "Aulora",
    description: "Quiz en direct et présentations notées pour la classe.",
    start_url: "/",
    display: "standalone",
    background_color: "#EBECF0",
    theme_color: "#223D4D",
    lang: "fr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
