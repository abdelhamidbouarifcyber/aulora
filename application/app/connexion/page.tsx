"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { RequireBackend, useBackend } from "@/components/providers/BackendProvider";
import { TeacherProvider, useTeacher } from "@/components/providers/TeacherProvider";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { ThemeToggle } from "@/components/ui/Theme";
import { useToast } from "@/components/ui/Toast";
import { friendlyError } from "@/lib/errors";

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-night p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <LogoMark className="h-9 w-9" tone="dark" />
          <span className="font-display text-2xl font-bold">Aulora</span>
        </Link>
        <div className="relative z-10 max-w-md">
          <p className="font-display text-4xl leading-tight font-bold">Votre classe vous attend.</p>
          <p className="mt-4 text-[#c9d6dd]">
            Créez un quiz ou organisez les présentations orales en quelques minutes. Les étudiants n&apos;ont besoin que du code.
          </p>
        </div>
        <svg viewBox="0 0 64 64" className="absolute -right-24 -bottom-28 h-[34rem] w-[34rem]" aria-hidden>
          <path d="M54.83 35.42A24 24 0 0 1 9.17 35.42" fill="none" stroke="var(--sky)" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M46.27 32.64A15 15 0 0 1 17.73 32.64" fill="none" stroke="var(--grey)" strokeOpacity="0.25" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="32" cy="26" r="8.5" fill="var(--orange)" />
        </svg>
        <p className="relative z-10 text-sm text-[#9fb3bf]">Espace réservé aux enseignants.</p>
      </aside>
      <div className="flex flex-col">
        <header className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-2 hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Accueil
          </Link>
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center px-5 pb-16 sm:px-8">
          <RequireBackend>
            <TeacherProvider>
              <LoginForms />
            </TeacherProvider>
          </RequireBackend>
        </main>
      </div>
    </div>
  );
}

function LoginForms() {
  const backend = useBackend();
  const { user, loading } = useTeacher();
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!loading && user) {
      const back = new URLSearchParams(window.location.search).get("retour");
      router.replace(back && back.startsWith("/enseignant") ? back : "/enseignant");
    }
  }, [loading, user, router]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) e.email = "Indiquez une adresse e-mail valide.";
    if (!password) e.password = "Indiquez votre mot de passe.";
    if (tab === "register") {
      if (!name.trim()) e.name = "Indiquez votre nom.";
      if (password.length < 8) e.password = "Le mot de passe doit contenir au moins 8 caractères.";
      if (confirm !== password) e.confirm = "Les deux mots de passe ne sont pas identiques.";
    }
    setFieldErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    if (!validate()) return;
    setBusy(true);
    try {
      if (tab === "login") await backend.signInTeacher(email, password);
      else await backend.registerTeacher(name, email, password);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setFieldErrors({ email: "Saisissez d'abord votre adresse e-mail." });
      return;
    }
    try {
      await backend.sendPasswordReset(email);
      toast.success(backend.mode === "demo" ? "Mode démo : aucun e-mail n'est envoyé." : "Un e-mail de réinitialisation vous a été envoyé.");
    } catch (err) {
      toast.error(friendlyError(err));
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="mb-8 lg:hidden">
        <Logo />
      </div>
      <h1 className="text-3xl font-bold">{tab === "login" ? "Connexion enseignant" : "Créer le compte enseignant"}</h1>
      <p className="mt-2 text-muted">
        {tab === "login" ? "Retrouvez vos sessions et vos résultats." : "Choisissez vous-même votre mot de passe : il n'est jamais écrit dans le code."}
      </p>

      <Segmented
        className="mt-6 w-full"
        label="Choisir une action"
        value={tab}
        onChange={(v) => {
          setTab(v);
          setError(null);
          setFieldErrors({});
        }}
        options={[
          { value: "login", label: "Se connecter" },
          { value: "register", label: "Créer un compte" },
        ]}
      />

      {backend.mode === "demo" && (
        <Callout className="mt-5" title="Mode démonstration">
          Les comptes et les sessions restent dans ce navigateur. Le compte est activé immédiatement.
        </Callout>
      )}

      <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
        {tab === "register" && (
          <Input label="Nom affiché" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={fieldErrors.name} placeholder="ex. Mme Benali" />
        )}
        <Input label="Adresse e-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrors.email} />
        <Input
          label="Mot de passe"
          type="password"
          autoComplete={tab === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          hint={tab === "register" ? "Au moins 8 caractères." : undefined}
        />
        {tab === "register" && (
          <Input label="Confirmez le mot de passe" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={fieldErrors.confirm} />
        )}
        {error && <Callout tone="danger">{error}</Callout>}
        <Button type="submit" size="lg" block loading={busy}>
          {tab === "login" ? "Se connecter" : "Créer mon compte"}
        </Button>
        {tab === "login" && (
          <button type="button" onClick={reset} className="w-full text-center text-sm font-semibold text-ink-2 underline-offset-4 hover:underline">
            Mot de passe oublié ?
          </button>
        )}
        {tab === "register" && backend.mode === "firebase" && (
          <p className="text-sm text-muted">
            Par sécurité, un nouveau compte doit être activé une fois dans la console Firebase par le responsable du projet
            (guide, chapitre 5).
          </p>
        )}
      </form>
    </div>
  );
}
