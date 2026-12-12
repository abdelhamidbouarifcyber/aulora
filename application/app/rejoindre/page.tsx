"use client";

import { ArrowLeft, ListChecks, Presentation } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { RequireBackend, useBackend } from "@/components/providers/BackendProvider";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Feedback";
import { CodeInput } from "@/components/ui/CodeInput";
import { Input } from "@/components/ui/Field";
import { ThemeToggle } from "@/components/ui/Theme";
import { isValidSessionCode, normalizeCode } from "@/lib/code";
import { AppError, friendlyError } from "@/lib/errors";
import { ACTIVITY_LABEL, isSessionExpired } from "@/lib/format";
import type { Session } from "@/lib/types";
import { validateName } from "@/lib/validation";

export default function JoinPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" aria-label="Accueil Aulora">
          <Logo />
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-6 pb-16 sm:items-center sm:pt-0">
        <RequireBackend>
          <Suspense>
            <JoinFlow />
          </Suspense>
        </RequireBackend>
      </main>
    </div>
  );
}

function JoinFlow() {
  const backend = useBackend();
  const router = useRouter();
  const initialCode = normalizeCode(useSearchParams().get("code") ?? "");
  const [code, setCode] = useState(initialCode);
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nameErrors, setNameErrors] = useState<{ first?: string | null; last?: string | null }>({});
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const check = async (value = code) => {
    setCodeError(null);
    if (!isValidSessionCode(value)) {
      setCodeError("Le code contient 6 chiffres et ne commence pas par 0.");
      return;
    }
    setChecking(true);
    try {
      const id = await backend.resolveCode(value);
      if (!id) throw new AppError("INVALID_CODE");
      const s = await new Promise<Session | null>((resolve, reject) => {
        const unsub = backend.watchSession(id, "student", (v) => {
          resolve(v);
          setTimeout(unsub, 0);
        }, reject);
      });
      if (!s) throw new AppError("INVALID_CODE");
      if (s.status === "ended") throw new AppError("SESSION_ENDED");
      if (isSessionExpired(s)) throw new AppError("SESSION_EXPIRED");
      setSession(s);
    } catch (err) {
      setCodeError(friendlyError(err, "Impossible de vérifier le code. Vérifiez votre connexion."));
    } finally {
      setChecking(false);
    }
  };

  // Code reçu dans le lien d'invitation : vérification automatique.
  useEffect(() => {
    if (initialCode.length !== 6) return;
    const t = setTimeout(() => void check(initialCode), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const errs = { first: validateName(firstName, "prénom"), last: validateName(lastName, "nom") };
    setNameErrors(errs);
    if (errs.first || errs.last) return;
    setJoining(true);
    setJoinError(null);
    try {
      await backend.joinSession(session.id, firstName, lastName);
      router.push(`/s/${session.id}`);
    } catch (err) {
      setJoinError(friendlyError(err));
      setJoining(false);
    }
  };

  if (!session) {
    return (
      <form
        className="w-full max-w-md text-center"
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <h1 className="text-3xl font-bold sm:text-4xl">Rejoindre une session</h1>
        <p className="mt-2 text-muted">Saisissez le code à 6 chiffres donné par votre enseignant.</p>
        <div className="mt-8 flex justify-center">
          <CodeInput value={code} onChange={(v) => { setCode(v); setCodeError(null); }} onComplete={(v) => void check(v)} invalid={!!codeError} autoFocus />
        </div>
        {codeError && (
          <p role="alert" className="mt-4 text-danger" data-testid="code-error">
            {codeError}
          </p>
        )}
        <Button type="submit" size="lg" block className="mt-8" loading={checking} disabled={code.length !== 6}>
          Continuer
        </Button>
      </form>
    );
  }

  return (
    <form className="w-full max-w-md" onSubmit={join} noValidate>
      <button type="button" onClick={() => setSession(null)} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Changer de code
      </button>
      <div className="panel flex items-center gap-4 p-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft">
          {session.type === "quiz" ? <ListChecks className="h-6 w-6" /> : <Presentation className="h-6 w-6" />}
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted">
            {ACTIVITY_LABEL[session.type]}
            {session.className ? `, ${session.className}` : ""}
          </p>
          <p className="truncate font-display text-lg font-bold" data-testid="join-session-title">
            {session.title}
          </p>
        </div>
      </div>
      <h1 className="mt-8 text-3xl font-bold">Qui êtes-vous ?</h1>
      <p className="mt-1 text-muted">Votre enseignant verra ce nom dans la liste de la classe.</p>
      <div className="mt-6 space-y-4">
        <Input label="Prénom" autoComplete="given-name" value={firstName} maxLength={40} onChange={(e) => setFirstName(e.target.value)} error={nameErrors.first} autoFocus />
        <Input label="Nom" autoComplete="family-name" value={lastName} maxLength={40} onChange={(e) => setLastName(e.target.value)} error={nameErrors.last} />
      </div>
      {joinError && <Callout tone="danger" className="mt-4">{joinError}</Callout>}
      <Button type="submit" size="lg" block className="mt-6" loading={joining}>
        Entrer dans la salle
      </Button>
    </form>
  );
}
