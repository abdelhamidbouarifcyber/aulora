"use client";

import { Copy, LogOut } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/brand/Logo";
import { useBackend } from "@/components/providers/BackendProvider";
import { useTeacher } from "@/components/providers/TeacherProvider";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { useToast } from "@/components/ui/Toast";
import { TeacherShell } from "./TeacherShell";

/** Protège l'espace enseignant : connexion obligatoire et compte activé. */
export function TeacherGate({ children }: { children: React.ReactNode }) {
  const { loading, user, profile } = useTeacher();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(`/connexion?retour=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center" data-testid="teacher-guard">
        <Spinner label="Vérification de votre accès…" />
      </div>
    );
  }
  if (!profile || !profile.active) return <PendingActivation uid={user.uid} email={user.email} />;
  return <TeacherShell>{children}</TeacherShell>;
}

function PendingActivation({ uid, email }: { uid: string; email: string | null }) {
  const backend = useBackend();
  const toast = useToast();
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold">Votre compte attend son activation</h1>
      <p className="mt-3 text-lg text-ink-2">
        Le compte <strong>{email}</strong> existe, mais il n&apos;a pas encore le rôle enseignant. Cette étape se fait une seule
        fois, dans la console Firebase, par le responsable du projet.
      </p>
      <div className="panel mt-8 p-5">
        <p className="text-sm font-semibold text-ink-2">Identifiant du compte (UID)</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <code className="rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm break-all" data-testid="pending-uid">
            {uid}
          </code>
          <Button
            variant="outline"
            size="sm"
            icon={<Copy className="h-4 w-4" />}
            onClick={async () => {
              await navigator.clipboard.writeText(uid);
              toast.success("Identifiant copié.");
            }}
          >
            Copier
          </Button>
        </div>
      </div>
      <ol className="mt-8 list-decimal space-y-2 pl-5 text-ink-2">
        <li>Ouvrez la console Firebase, puis Firestore Database.</li>
        <li>Créez la collection <code className="font-mono">teachers</code> si elle n&apos;existe pas.</li>
        <li>
          Ajoutez un document dont l&apos;identifiant est l&apos;UID ci-dessus, avec le champ <code className="font-mono">active</code> de type
          booléen à <code className="font-mono">true</code>.
        </li>
        <li>Revenez ici : la page s&apos;ouvre toute seule.</li>
      </ol>
      <p className="mt-4 text-sm text-muted">Le guide PDF (chapitre 5) montre chaque clic.</p>
      <Button variant="ghost" className="mt-8 self-start" icon={<LogOut className="h-4 w-4" />} onClick={() => backend.signOutTeacher()}>
        Se déconnecter
      </Button>
    </main>
  );
}
