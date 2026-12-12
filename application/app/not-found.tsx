import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <LogoMark className="h-16 w-16" />
      <h1 className="mt-6 text-3xl font-bold">Page introuvable</h1>
      <p className="mt-2 max-w-md text-ink-2">L&apos;adresse est peut-être incomplète. Revenez à l&apos;accueil pour saisir un code de session.</p>
      <Link href="/" className="mt-8 inline-flex h-11 items-center rounded-[var(--radius-control)] bg-accent px-5 font-semibold text-black">
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
