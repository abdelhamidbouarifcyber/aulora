"use client";

import { BarChart3, FolderOpen, LayoutGrid, LogOut, Plus, Settings, WifiOff } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { useBackend } from "@/components/providers/BackendProvider";
import { useActiveTeacher } from "@/components/providers/TeacherProvider";
import { ThemeToggle } from "@/components/ui/Theme";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import { useOnline } from "@/lib/hooks";

const NAV = [
  { href: "/enseignant", label: "Tableau de bord", short: "Accueil", icon: LayoutGrid, exact: true },
  { href: "/enseignant/sessions", label: "Mes sessions", short: "Sessions", icon: FolderOpen },
  { href: "/enseignant/sessions/nouvelle", label: "Créer une session", short: "Créer", icon: Plus },
  { href: "/enseignant/resultats", label: "Résultats", short: "Résultats", icon: BarChart3 },
  { href: "/enseignant/parametres", label: "Paramètres", short: "Réglages", icon: Settings },
];

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  if (href === "/enseignant/sessions") return pathname.startsWith(href) && !pathname.startsWith("/enseignant/sessions/nouvelle");
  return pathname.startsWith(href);
}

export function TeacherShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const backend = useBackend();
  const { user, profile } = useActiveTeacher();
  const online = useOnline();
  const name = profile.displayName || user.displayName || user.email || "Enseignant";

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <Link href="/enseignant" className="px-2">
          <Logo />
        </Link>
        <nav className="mt-10 flex flex-col gap-1" aria-label="Espace enseignant">
          {NAV.map(({ href, label, icon: Icon, exact }) => {
            const active = isActive(pathname, href, exact);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 font-semibold transition-colors",
                  active ? "bg-night text-white dark:bg-surface-3" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                  href.endsWith("nouvelle") && !active && "text-ink",
                )}
              >
                <Icon className={cn("h-5 w-5", href.endsWith("nouvelle") && !active && "text-orange")} aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3">
          {backend.mode === "demo" && (
            <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning">Mode démo : données gardées dans ce navigateur.</p>
          )}
          <div className="flex items-center gap-3 rounded-[var(--radius-control)] border border-line p-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky font-display text-sm font-bold text-black">
              {initials(name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <ThemeToggle className="h-9 w-9" />
          </div>
          <button
            type="button"
            onClick={() => backend.signOutTeacher()}
            className="flex w-full items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink"
          >
            <LogOut className="h-4 w-4" /> Se déconnecter
          </button>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/85 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/enseignant">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button type="button" aria-label="Se déconnecter" onClick={() => backend.signOutTeacher()} className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] text-ink-2 hover:bg-surface-2">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>
        {!online && (
          <div role="status" className="flex items-center justify-center gap-2 bg-warning-soft px-4 py-2 text-sm font-semibold text-warning">
            <WifiOff className="h-4 w-4" /> Connexion perdue. Vos changements seront envoyés au retour du réseau.
          </div>
        )}
        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <nav aria-label="Navigation mobile" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.map(({ href, short, icon: Icon, exact }) => {
          const active = isActive(pathname, href, exact);
          const create = href.endsWith("nouvelle");
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold">
              <span
                className={cn(
                  "flex h-8 w-12 items-center justify-center rounded-full transition-colors",
                  create ? "bg-accent text-black" : active ? "bg-night text-white dark:bg-surface-3" : "text-muted",
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className={active ? "text-ink" : "text-muted"}>{short}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** En-tête de page cohérent dans l'espace enseignant. */
export function PageHeader({ title, description, actions, back }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; back?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back}
        <h1 className="text-3xl font-bold sm:text-[2.4rem]">{title}</h1>
        {description && <div className="mt-2 max-w-2xl text-ink-2">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
