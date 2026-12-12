"use client";

import { motion, useReducedMotion } from "framer-motion";
import { BarChart3, ClipboardCheck, ListChecks, Presentation, Timer, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { Button, LinkButton } from "@/components/ui/Button";
import { CodeInput } from "@/components/ui/CodeInput";
import { ThemeToggle } from "@/components/ui/Theme";

export default function HomePage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const reduce = useReducedMotion();

  const go = (c = code) => {
    if (c.length === 6) router.push(`/rejoindre?code=${c}`);
  };

  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Navigation principale">
          <ThemeToggle />
          <LinkButton href="/connexion" variant="outline" size="sm">
            Espace enseignant
          </LinkButton>
        </nav>
      </header>

      <main>
        {/* Héros : la saisie du code, geste d'entrée de chaque élève */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-8 pb-20 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div>
            <h1 className="max-w-xl text-[2.6rem] font-extrabold text-ink sm:text-6xl">La classe prend la parole.</h1>
            <p className="mt-5 max-w-lg text-lg text-ink-2 sm:text-xl">
              Lancez un quiz en direct ou organisez les présentations orales. Vos étudiants rejoignent avec un code, sans
              créer de compte. Vous gardez la main sur le temps et sur les notes.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/connexion" size="lg">
                Créer une session
              </LinkButton>
              <LinkButton href="#fonctionnement" variant="ghost" size="lg">
                Voir comment ça marche
              </LinkButton>
            </div>
          </div>

          <div className="relative">
            <motion.svg
              viewBox="0 0 64 64"
              className="pointer-events-none absolute top-1/2 left-1/2 hidden h-[54rem] w-[54rem] -translate-x-1/2 -translate-y-[47%] opacity-25 lg:block dark:opacity-40"
              aria-hidden
            >
              <motion.path
                d="M54.83 35.42A24 24 0 0 1 9.17 35.42"
                fill="none"
                stroke="var(--night)"
                className="dark:stroke-sky"
                strokeWidth="1.2"
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.4, ease: "easeInOut" }}
              />
              <motion.path
                d="M46.27 32.64A15 15 0 0 1 17.73 32.64"
                fill="none"
                stroke="var(--sky)"
                strokeWidth="1.2"
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1, delay: 0.25, ease: "easeInOut" }}
              />
              <motion.circle
                cx="32"
                cy="26"
                r="8.5"
                fill="var(--orange)"
                initial={reduce ? false : { cy: 36, opacity: 0 }}
                animate={{ cy: 26, opacity: 1 }}
                transition={{ duration: 1.2, delay: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
              />
            </motion.svg>

            <form
              className="panel shadow-float relative mx-auto max-w-md p-6 sm:p-8"
              onSubmit={(e) => {
                e.preventDefault();
                go();
              }}
            >
              <p className="font-display text-2xl font-bold">Vous êtes étudiant ?</p>
              <p className="mt-1 text-muted">Saisissez le code affiché par votre enseignant.</p>
              <div className="mt-6 flex justify-center">
                <CodeInput value={code} onChange={setCode} onComplete={(c) => go(c)} />
              </div>
              <Button type="submit" block size="lg" className="mt-6" disabled={code.length !== 6}>
                Rejoindre la session
              </Button>
              <p className="mt-4 text-center text-sm text-muted">Aucune installation. Fonctionne sur téléphone, tablette et ordinateur.</p>
            </form>
          </div>
        </section>

        {/* Fonctionnement : une vraie séquence en trois temps */}
        <section id="fonctionnement" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">Trois étapes, du tableau aux résultats</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3">
              {[
                {
                  t: "Préparez",
                  d: "Choisissez un quiz ou des présentations, réglez le temps et la façon de noter. L'assistant vous guide en cinq écrans.",
                },
                {
                  t: "Partagez le code",
                  d: "Un code à six chiffres apparaît. Les étudiants le saisissent avec leur prénom et leur nom, et vous les voyez arriver en direct.",
                },
                {
                  t: "Validez les notes",
                  d: "Les quiz se corrigent seuls. Pour les présentations, combinez votre note et celle de la classe, puis exportez en CSV ou PDF.",
                },
              ].map((s, i) => (
                <li key={s.t} className="relative pl-14">
                  <span className="absolute top-0 left-0 flex h-10 w-10 items-center justify-center rounded-full border-2 border-night font-display text-lg font-bold dark:border-sky">
                    {i + 1}
                  </span>
                  <h3 className="text-xl font-bold">{s.t}</h3>
                  <p className="mt-2 text-ink-2">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Deux activités */}
        <section className="mx-auto grid max-w-6xl gap-6 px-5 py-20 sm:px-8 lg:grid-cols-2">
          <article className="panel overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line px-7 py-5">
              <ListChecks className="h-6 w-6 text-orange" aria-hidden />
              <h2 className="text-2xl font-bold">Quiz</h2>
            </div>
            <div className="grid gap-6 p-7 sm:grid-cols-[1fr_auto]">
              <ul className="space-y-3 text-ink-2">
                <li>QCM et Vrai / Faux, avec points et temps par question.</li>
                <li>Les bonnes réponses restent cachées jusqu&apos;à ce que vous les montriez.</li>
                <li>Une seule réponse par question et par étudiant.</li>
                <li>Correction automatique, ramenée sur 10, 20 ou 100.</li>
              </ul>
              <div className="flex flex-col gap-2 self-start rounded-2xl bg-surface-2 p-4 text-sm" aria-hidden>
                <span className="font-semibold">Question 3 / 8</span>
                {["Paris", "Lyon", "Marseille"].map((c, i) => (
                  <span
                    key={c}
                    className={i === 0 ? "rounded-xl border-2 border-night bg-surface px-3 py-2 font-semibold dark:border-sky" : "rounded-xl border border-line bg-surface px-3 py-2"}
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          </article>
          <article className="panel overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line px-7 py-5">
              <Presentation className="h-6 w-6 text-orange" aria-hidden />
              <h2 className="text-2xl font-bold">Présentation</h2>
            </div>
            <div className="grid gap-6 p-7 sm:grid-cols-[1fr_auto]">
              <ul className="space-y-3 text-ink-2">
                <li>Ordre de passage manuel (glisser-déposer) ou tiré au sort.</li>
                <li>Minuteur géant : préparation, présentation, questions.</li>
                <li>Grille de critères que vous définissez.</li>
                <li>Note de l&apos;enseignant, des camarades, ou les deux (50/50, 70/30…).</li>
              </ul>
              <div className="flex flex-col items-center justify-center rounded-2xl bg-surface-2 p-4" aria-hidden>
                <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="var(--ring-track)" strokeWidth="8" />
                  <circle cx="50" cy="50" r="42" fill="none" stroke="var(--orange)" strokeWidth="8" strokeLinecap="round" strokeDasharray="264" strokeDashoffset="92" />
                </svg>
                <span className="mt-1 font-display font-bold tabular">03:12</span>
              </div>
            </div>
          </article>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
          <div className="grid gap-8 rounded-[var(--radius-stage)] bg-night px-7 py-12 text-white sm:px-12 md:grid-cols-[1.2fr_1fr] md:items-center">
            <div>
              <h2 className="text-3xl font-bold">Tout ce qu&apos;il faut, rien de plus</h2>
              <p className="mt-3 max-w-lg text-[#c9d6dd]">
                Aulora se concentre sur deux moments forts du cours. Pas de cahier de textes, pas d&apos;emploi du temps :
                juste une classe qui participe.
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-4 text-sm">
              {[
                { i: Users, t: "Présence en direct" },
                { i: Timer, t: "Minuteurs partagés" },
                { i: ClipboardCheck, t: "Notes validées par vous" },
                { i: BarChart3, t: "Exports CSV et PDF" },
              ].map(({ i: Icon, t }) => (
                <li key={t} className="flex items-center gap-3 rounded-2xl bg-white/8 px-4 py-3">
                  <Icon className="h-5 w-5 text-sky" aria-hidden />
                  <span className="font-semibold">{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:px-8">
          <span className="flex items-center gap-2">
            <LogoMark className="h-6 w-6" /> Aulora — version 1
          </span>
          <span className="flex gap-5">
            <Link href="/rejoindre" className="hover:text-ink">
              Rejoindre une session
            </Link>
            <Link href="/connexion" className="hover:text-ink">
              Espace enseignant
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
