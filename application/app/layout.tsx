import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/atkinson-hyperlegible-next/400.css";
import "@fontsource/atkinson-hyperlegible-next/600.css";
import "@fontsource/atkinson-hyperlegible-next/700.css";
import "./globals.css";
import { BackendProvider } from "@/components/providers/BackendProvider";
import { ThemeProvider, themeInitScript } from "@/components/ui/Theme";
import { ToastProvider } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: { default: "Aulora — la classe prend la parole", template: "%s · Aulora" },
  description:
    "Quiz en direct et présentations notées : Aulora relie l'enseignant et ses étudiants avec un simple code de session.",
  applicationName: "Aulora",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EBECF0" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          <ToastProvider>
            <BackendProvider>{children}</BackendProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
