"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEMO_FLAG_KEY } from "@/firebase/config";
import { errorCode } from "@/lib/errors";
import { getBackend, type Backend } from "@/services/backend";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";

type State = { status: "loading" } | { status: "ready"; backend: Backend } | { status: "unconfigured" } | { status: "error"; error: unknown };

const BackendContext = createContext<State>({ status: "loading" });

export function BackendProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    getBackend()
      .then((backend) => setState({ status: "ready", backend }))
      .catch((error) => setState(errorCode(error) === "FIREBASE_NOT_CONFIGURED" ? { status: "unconfigured" } : { status: "error", error }));
  }, []);
  return <BackendContext.Provider value={state}>{children}</BackendContext.Provider>;
}

export function useBackendState(): State {
  return useContext(BackendContext);
}

/** Renvoie le service de données ; à utiliser sous <RequireBackend>. */
export function useBackend(): Backend {
  const s = useContext(BackendContext);
  if (s.status !== "ready") throw new Error("Service de données indisponible.");
  return s.backend;
}

export function RequireBackend({ children }: { children: ReactNode }) {
  const s = useBackendState();
  if (s.status === "loading")
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  if (s.status === "unconfigured") return <SetupScreen />;
  if (s.status === "error")
    return (
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <h1 className="text-2xl font-bold">Impossible de démarrer l&apos;application</h1>
        <p className="mt-2 text-muted">Vérifiez la configuration Firebase dans le fichier .env.local puis rechargez la page.</p>
      </div>
    );
  return <>{children}</>;
}

function SetupScreen() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold sm:text-4xl">Firebase n&apos;est pas encore configuré</h1>
      <p className="mt-3 text-lg text-ink-2">
        Aulora a besoin de votre projet Firebase pour enregistrer les sessions. Il suffit de remplir un fichier.
      </p>
      <ol className="mt-8 space-y-4">
        {[
          "Copiez le fichier .env.example (dans le dossier application) et renommez la copie en .env.local.",
          "Collez-y les valeurs de configuration de votre application web Firebase.",
          "Arrêtez le serveur (Ctrl + C) puis relancez npm run dev.",
        ].map((step, i) => (
          <li key={step} className="flex gap-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-night font-display font-bold text-white">{i + 1}</span>
            <span className="pt-1 text-ink-2">{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-muted">Tout est expliqué pas à pas dans le guide PDF, chapitres 3 et 4.</p>
      <div className="mt-10 rounded-[var(--radius-panel)] border border-line bg-surface p-5">
        <p className="font-semibold">Envie d&apos;essayer tout de suite ?</p>
        <p className="mt-1 text-sm text-muted">
          Le mode démonstration garde les données dans ce navigateur uniquement. Il ne convient pas à une vraie classe.
        </p>
        <Button
          className="mt-4"
          variant="secondary"
          onClick={() => {
            localStorage.setItem(DEMO_FLAG_KEY, "1");
            window.location.reload();
          }}
        >
          Essayer en mode démo
        </Button>
      </div>
    </main>
  );
}
