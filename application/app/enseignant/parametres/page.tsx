"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/TeacherShell";
import { useBackend } from "@/components/providers/BackendProvider";
import { useActiveTeacher } from "@/components/providers/TeacherProvider";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { useTheme, type ThemeChoice } from "@/components/ui/Theme";
import { useToast } from "@/components/ui/Toast";
import { DEMO_FLAG_KEY } from "@/firebase/config";
import { friendlyError } from "@/lib/errors";

export default function SettingsPage() {
  const backend = useBackend();
  const { user, profile } = useActiveTeacher();
  const toast = useToast();
  const { choice, setChoice } = useTheme();
  const [name, setName] = useState(profile.displayName || user.displayName || "");
  const [school, setSchool] = useState(profile.school);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Indiquez votre nom.");
    if (name.trim().length > 60 || school.trim().length > 80) return setError("Le nom ou l'établissement est trop long.");
    setError(null);
    setSaving(true);
    try {
      await backend.updateTeacherProfile(user.uid, { displayName: name.trim(), school: school.trim() });
      toast.success("Profil enregistré.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Paramètres" description="Votre profil et l'apparence de l'application." />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <form className="panel space-y-5 p-6 sm:p-8" onSubmit={save}>
          <h2 className="text-xl font-bold">Profil enseignant</h2>
          <Input label="Nom affiché" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} error={error} />
          <Input label="Établissement" optional value={school} maxLength={80} onChange={(e) => setSchool(e.target.value)} />
          <Input label="Adresse e-mail" value={user.email ?? ""} disabled hint="L'adresse de connexion se modifie dans la console Firebase." />
          <Button type="submit" loading={saving}>
            Enregistrer
          </Button>
        </form>
        <div className="space-y-6">
          <section className="panel p-6">
            <h2 className="text-xl font-bold">Apparence</h2>
            <p className="mt-1 mb-4 text-sm text-muted">Le mode « Système » suit le réglage de votre appareil.</p>
            <Segmented<ThemeChoice>
              label="Thème"
              value={choice}
              onChange={setChoice}
              options={[
                { value: "light", label: "Clair" },
                { value: "dark", label: "Sombre" },
                { value: "system", label: "Système" },
              ]}
            />
          </section>
          <section className="panel space-y-4 p-6">
            <h2 className="text-xl font-bold">Compte</h2>
            {backend.mode === "demo" && (
              <Callout tone="warning" title="Mode démonstration">
                Les données restent dans ce navigateur.
                {typeof window !== "undefined" && localStorage.getItem(DEMO_FLAG_KEY) === "1" && (
                  <button
                    type="button"
                    className="mt-2 block font-semibold underline"
                    onClick={() => {
                      localStorage.removeItem(DEMO_FLAG_KEY);
                      window.location.replace(window.location.origin);
                    }}
                  >
                    Quitter le mode démo
                  </button>
                )}
              </Callout>
            )}
            <Button variant="outline" icon={<LogOut className="h-4 w-4" />} onClick={() => backend.signOutTeacher()}>
              Se déconnecter
            </Button>
          </section>
        </div>
      </div>
    </>
  );
}
