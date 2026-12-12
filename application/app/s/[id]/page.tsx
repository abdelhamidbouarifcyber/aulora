"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { RequireBackend, useBackend } from "@/components/providers/BackendProvider";
import { Spinner } from "@/components/ui/Feedback";
import { ThemeToggle } from "@/components/ui/Theme";
import { StudentRoom } from "@/modules/session/StudentRoom";

export default function StudentSessionPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-3 sm:px-8 sm:py-5">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 flex-col px-4 pb-12 sm:px-8">
        <RequireBackend>
          <StudentGate />
        </RequireBackend>
      </main>
    </div>
  );
}

/** Vérifie l'identité invité de l'onglet avant d'afficher la salle. */
function StudentGate() {
  const { id } = useParams<{ id: string }>();
  const backend = useBackend();
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    backend
      .ensureStudent()
      .then(() => !cancelled && setReady(true))
      .catch(() => router.replace("/rejoindre"));
    return () => {
      cancelled = true;
    };
  }, [backend, router]);

  if (!ready)
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner label="Connexion à la salle…" />
      </div>
    );
  return <StudentRoom sessionId={id} />;
}
