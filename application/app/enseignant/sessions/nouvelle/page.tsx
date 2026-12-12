"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Copy, ListChecks, Pencil, Presentation, Share2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/TeacherShell";
import { useBackend } from "@/components/providers/BackendProvider";
import { useActiveTeacher } from "@/components/providers/TeacherProvider";
import { Button, LinkButton } from "@/components/ui/Button";
import { Callout, StatusBadge } from "@/components/ui/Feedback";
import { Input, NumberInput, Switch, Textarea } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatCode } from "@/lib/code";
import { friendlyError } from "@/lib/errors";
import { ACTIVITY_LABEL, METHOD_LABEL, formatDate, minutesLabel } from "@/lib/format";
import { DEFAULT_CRITERIA, criteriaTotal } from "@/lib/grading";
import type { ActivityType, GradingMethod } from "@/lib/types";
import { SCALE_OPTIONS, defaultDraft, hasErrors, validateGeneral, validateGrading, type DraftErrors, type SessionDraft } from "@/lib/validation";
import { CriteriaEditor } from "@/modules/presentation/CriteriaEditor";
import { WeightsEditor } from "@/modules/session/WeightsEditor";

const STEPS = ["Activité", "Paramètres", "Notation", "Récapitulatif", "Code"];

export default function NewSessionPage() {
  const backend = useBackend();
  const { user } = useActiveTeacher();
  const toast = useToast();
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<SessionDraft>(() => defaultDraft("quiz", DEFAULT_CRITERIA));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<{ id: string; code: string } | null>(null);

  const set = <K extends keyof SessionDraft>(k: K, v: SessionDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const chooseType = (type: ActivityType) => {
    setDraft((d) => ({ ...defaultDraft(type, DEFAULT_CRITERIA), title: d.title, description: d.description, className: d.className, date: d.date }));
    setStep(1);
  };

  const next = () => {
    if (step === 1) {
      const e = validateGeneral(draft);
      setErrors(e);
      if (hasErrors(e)) return;
    }
    if (step === 2) {
      const e = validateGrading(draft);
      setErrors(e);
      if (hasErrors(e)) return;
    }
    setStep((s) => Math.min(s + 1, 3));
  };

  const create = async () => {
    const e = { ...validateGeneral(draft), ...validateGrading(draft) };
    if (hasErrors(e)) {
      setErrors(e);
      setStep(validateGeneral(draft) && hasErrors(validateGeneral(draft)) ? 1 : 2);
      return;
    }
    setCreating(true);
    try {
      const res = await backend.createSession(user.uid, draft);
      setCreated(res);
      setStep(4);
      toast.success("Session créée.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <PageHeader title="Créer une session" description="Cinq étapes simples. Vous pourrez encore modifier les questions et l'ordre de passage ensuite." />

      <ol className="mb-8 flex flex-wrap gap-2" aria-label="Étapes">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-8 items-center gap-2 rounded-full pr-3.5 pl-1 text-sm font-semibold",
                i === step ? "bg-night text-white dark:bg-sky dark:text-black" : i < step ? "bg-surface text-ink-2" : "text-muted",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-xs",
                  i === step ? "bg-white/20" : i < step ? "bg-success-soft text-success" : "bg-surface-3",
                )}
              >
                {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={cn(i !== step && "hidden sm:inline")}>{label}</span>
            </span>
          </li>
        ))}
      </ol>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={reduce ? false : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
          transition={{ duration: 0.22 }}
        >
          {step === 0 && <StepActivity current={draft.type} onChoose={chooseType} />}
          {step === 1 && <StepGeneral draft={draft} set={set} errors={errors} />}
          {step === 2 && <StepGrading draft={draft} set={set} setDraft={setDraft} errors={errors} />}
          {step === 3 && <StepReview draft={draft} goTo={setStep} />}
          {step === 4 && created && <StepCreated draft={draft} created={created} />}
        </motion.div>
      </AnimatePresence>

      {step > 0 && step < 4 && (
        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
          <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep((s) => s - 1)}>
            Retour
          </Button>
          {step < 3 ? (
            <Button onClick={next}>
              Continuer <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={create} loading={creating} size="lg">
              Créer la session
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function StepActivity({ current, onChoose }: { current: ActivityType; onChoose: (t: ActivityType) => void }) {
  const cards: { type: ActivityType; title: string; text: string; icon: typeof ListChecks; points: string[] }[] = [
    {
      type: "quiz",
      title: "Quiz",
      text: "Créez des questions interactives pour la classe.",
      icon: ListChecks,
      points: ["QCM et Vrai / Faux", "Temps et points par question", "Correction automatique"],
    },
    {
      type: "presentation",
      title: "Présentation",
      text: "Organisez les présentations des étudiants avec minuteur et évaluation.",
      icon: Presentation,
      points: ["Ordre manuel ou aléatoire", "Minuteur géant", "Notes enseignant et camarades"],
    },
  ];
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {cards.map(({ type, title, text, icon: Icon, points }) => (
        <button
          key={type}
          type="button"
          onClick={() => onChoose(type)}
          data-testid={`choose-${type}`}
          className={cn(
            "group panel relative flex flex-col items-start p-7 text-left transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-night hover:shadow-float dark:hover:border-sky",
            current === type && "border-night dark:border-sky",
          )}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-ink">
            <Icon className="h-7 w-7" />
          </span>
          <span className="mt-5 font-display text-2xl font-bold">{title}</span>
          <span className="mt-1 text-ink-2">{text}</span>
          <ul className="mt-5 space-y-1.5 text-sm text-muted">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-success" /> {p}
              </li>
            ))}
          </ul>
          <span className="mt-6 inline-flex items-center gap-2 font-semibold text-ink">
            Choisir {title.toLowerCase()} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </button>
      ))}
    </div>
  );
}

function StepGeneral({ draft, set, errors }: { draft: SessionDraft; set: <K extends keyof SessionDraft>(k: K, v: SessionDraft[K]) => void; errors: DraftErrors }) {
  return (
    <div className="panel grid gap-6 p-6 sm:p-8 md:grid-cols-2">
      <Input
        label="Titre de la session"
        wrapperClassName="md:col-span-2"
        value={draft.title}
        maxLength={80}
        onChange={(e) => set("title", e.target.value)}
        error={errors.title}
        placeholder={draft.type === "quiz" ? "ex. Révision — La Révolution française" : "ex. Exposés — Énergies renouvelables"}
      />
      <div className="md:col-span-2">
        <Textarea
          label="Description"
          optional
          value={draft.description}
          maxLength={400}
          onChange={(e) => set("description", e.target.value)}
          error={errors.description}
          hint="Visible par les étudiants dans la salle d'attente."
        />
      </div>
      <Input label="Classe" optional value={draft.className} maxLength={40} onChange={(e) => set("className", e.target.value)} error={errors.className} placeholder="ex. 2e année Bac — groupe B" />
      <Input label="Date" type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} error={errors.date} />
      <NumberInput
        label="Durée prévue (minutes)"
        min={5}
        max={480}
        value={draft.durationMinutes}
        onValueChange={(n) => set("durationMinutes", n)}
        error={errors.durationMinutes}
        hint="Sert de repère ; vous gardez la main sur le déroulement."
      />

      {draft.type === "quiz" ? (
        <div className="md:col-span-2 rounded-[var(--radius-panel)] bg-surface-2 p-5">
          <Switch
            checked={draft.showCorrectionToStudents}
            onChange={(v) => set("showCorrectionToStudents", v)}
            label="Montrer la correction aux étudiants"
            description="Après chaque question, quand vous cliquez sur « Afficher la réponse », les étudiants voient la bonne réponse et l'explication."
          />
        </div>
      ) : (
        <div className="md:col-span-2 grid gap-6 rounded-[var(--radius-panel)] bg-surface-2 p-5 sm:grid-cols-3">
          <NumberInput label="Temps de présentation (min)" min={0.5} max={60} step={0.5} value={draft.presentationMinutes} onValueChange={(n) => set("presentationMinutes", n)} error={errors.presentationMinutes} hint="Par étudiant." />
          <NumberInput label="Préparation (min)" min={0} max={30} step={0.5} value={draft.preparationMinutes} onValueChange={(n) => set("preparationMinutes", n)} error={errors.preparationMinutes} hint="0 pour ne pas en prévoir." />
          <NumberInput label="Questions-réponses (min)" min={0} max={30} step={0.5} value={draft.questionsMinutes} onValueChange={(n) => set("questionsMinutes", n)} error={errors.questionsMinutes} hint="0 pour ne pas en prévoir." />
          <div className="sm:col-span-3">
            <p className="mb-2 text-sm font-semibold text-ink-2">Ordre de passage</p>
            <Segmented
              label="Ordre de passage"
              value={draft.orderMode}
              onChange={(v) => set("orderMode", v)}
              options={[
                { value: "manual", label: "Manuel (glisser-déposer)" },
                { value: "random", label: "Aléatoire (tirage au sort)" },
              ]}
            />
            <p className="mt-2 text-sm text-muted">
              {draft.orderMode === "manual"
                ? "Vous placerez les étudiants dans l'ordre voulu une fois qu'ils auront rejoint la salle."
                : "Aulora tirera l'ordre au sort parmi les étudiants présents. Vous verrez le résultat avant de commencer."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function StepGrading({
  draft,
  set,
  setDraft,
  errors,
}: {
  draft: SessionDraft;
  set: <K extends keyof SessionDraft>(k: K, v: SessionDraft[K]) => void;
  setDraft: React.Dispatch<React.SetStateAction<SessionDraft>>;
  errors: DraftErrors;
}) {
  const methods: { value: GradingMethod; title: string; text: string }[] = [
    { value: "teacher", title: "Enseignant", text: "Vous seul attribuez les notes." },
    { value: "students", title: "Étudiants", text: "Les camarades évaluent avec vos critères. Personne ne s'évalue soi-même." },
    { value: "combined", title: "Combinée", text: "Votre note et la moyenne des camarades, selon la répartition choisie." },
  ];

  return (
    <div className="space-y-6">
      <div className="panel p-6 sm:p-8">
        <h2 className="text-xl font-bold">Échelle de notation</h2>
        <p className="mt-1 text-muted">Les notes finales seront ramenées sur ce total.</p>
        <Segmented
          className="mt-4"
          label="Échelle de notation"
          value={draft.scaleMax}
          onChange={(v) => set("scaleMax", v)}
          options={SCALE_OPTIONS.map((s) => ({ value: s, label: `Sur ${s}` }))}
        />
        {errors.scaleMax && <p className="mt-2 text-sm text-danger">{errors.scaleMax}</p>}
      </div>

      {draft.type === "quiz" ? (
        <Callout title="Correction automatique">
          Chaque bonne réponse rapporte les points de la question. Le total est converti sur {draft.scaleMax}. Vous relirez et validerez les notes
          avant de les publier.
        </Callout>
      ) : (
        <>
          <div className="panel p-6 sm:p-8">
            <h2 className="text-xl font-bold">Qui note ?</h2>
            <div role="radiogroup" aria-label="Méthode de notation" className="mt-4 grid gap-3 md:grid-cols-3">
              {methods.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={draft.method === m.value}
                  onClick={() => set("method", m.value)}
                  className={cn(
                    "rounded-[var(--radius-panel)] border-2 p-4 text-left transition-colors",
                    draft.method === m.value ? "border-night bg-surface-2 dark:border-sky" : "border-line hover:border-line-strong",
                  )}
                >
                  <span className="flex items-center justify-between font-display text-lg font-bold">
                    {m.title}
                    {draft.method === m.value && <Check className="h-5 w-5 text-success" />}
                  </span>
                  <span className="mt-1 block text-sm text-muted">{m.text}</span>
                </button>
              ))}
            </div>
            {draft.method === "combined" && (
              <div className="mt-6">
                <WeightsEditor
                  teacher={draft.teacherWeight}
                  student={draft.studentWeight}
                  onChange={(t, s) => setDraft((d) => ({ ...d, teacherWeight: t, studentWeight: s }))}
                  error={errors.weights}
                />
              </div>
            )}
          </div>
          <div className="panel p-6 sm:p-8">
            <h2 className="text-xl font-bold">Critères d&apos;évaluation</h2>
            <p className="mt-1 mb-4 text-muted">Utilisés par vous et par les étudiants. Le total est ramené sur {draft.scaleMax}.</p>
            <CriteriaEditor criteria={draft.criteria} onChange={(c) => set("criteria", c)} error={errors.criteria} />
          </div>
        </>
      )}
    </div>
  );
}

function ReviewRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr]">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

function ReviewSection({ title, step, goTo, children }: { title: string; step: number; goTo: (s: number) => void; children: React.ReactNode }) {
  return (
    <section className="panel p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        <Button variant="ghost" size="sm" icon={<Pencil className="h-4 w-4" />} onClick={() => goTo(step)}>
          Modifier
        </Button>
      </div>
      <dl className="mt-2 divide-y divide-line">{children}</dl>
    </section>
  );
}

function StepReview({ draft, goTo }: { draft: SessionDraft; goTo: (s: number) => void }) {
  return (
    <div className="space-y-5">
      <ReviewSection title="Activité et paramètres" step={1} goTo={goTo}>
        <ReviewRow label="Activité">{ACTIVITY_LABEL[draft.type]}</ReviewRow>
        <ReviewRow label="Titre">{draft.title}</ReviewRow>
        {draft.description && <ReviewRow label="Description">{draft.description}</ReviewRow>}
        {draft.className && <ReviewRow label="Classe">{draft.className}</ReviewRow>}
        <ReviewRow label="Date">{formatDate(draft.date)}</ReviewRow>
        <ReviewRow label="Durée prévue">{draft.durationMinutes} min</ReviewRow>
        {draft.type === "quiz" ? (
          <ReviewRow label="Correction visible">{draft.showCorrectionToStudents ? "Oui, quand vous l'affichez" : "Non"}</ReviewRow>
        ) : (
          <>
            <ReviewRow label="Temps par étudiant">
              {minutesLabel(draft.presentationMinutes)} de présentation
              {draft.preparationMinutes > 0 && `, ${minutesLabel(draft.preparationMinutes)} de préparation`}
              {draft.questionsMinutes > 0 && `, ${minutesLabel(draft.questionsMinutes)} de questions`}
            </ReviewRow>
            <ReviewRow label="Ordre de passage">{draft.orderMode === "manual" ? "Manuel" : "Aléatoire"}</ReviewRow>
          </>
        )}
      </ReviewSection>
      <ReviewSection title="Notation" step={2} goTo={goTo}>
        <ReviewRow label="Échelle">Sur {draft.scaleMax}</ReviewRow>
        {draft.type === "quiz" ? (
          <ReviewRow label="Méthode">Correction automatique</ReviewRow>
        ) : (
          <>
            <ReviewRow label="Méthode">{METHOD_LABEL[draft.method]}</ReviewRow>
            {draft.method === "combined" && (
              <ReviewRow label="Répartition">
                {draft.teacherWeight} % enseignant, {draft.studentWeight} % étudiants
              </ReviewRow>
            )}
            <ReviewRow label="Critères">
              <ul className="space-y-1">
                {draft.criteria.map((c) => (
                  <li key={c.id} className="flex justify-between gap-4 font-normal">
                    <span>{c.label}</span>
                    <span className="font-display font-bold tabular">{c.maxPoints} pts</span>
                  </li>
                ))}
                <li className="flex justify-between gap-4 border-t border-line pt-1">
                  <span>Total</span>
                  <span className="font-display font-bold tabular">{criteriaTotal(draft.criteria)} pts</span>
                </li>
              </ul>
            </ReviewRow>
          </>
        )}
      </ReviewSection>
    </div>
  );
}

function StepCreated({ draft, created }: { draft: SessionDraft; created: { id: string; code: string } }) {
  const toast = useToast();
  const joinUrl = typeof window !== "undefined" ? `${window.location.origin}/rejoindre?code=${created.code}` : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(created.code);
      toast.success("Code copié.");
    } catch {
      toast.error("Impossible de copier automatiquement. Notez le code affiché.");
    }
  };
  const share = async () => {
    const text = `Rejoignez « ${draft.title} » sur Aulora avec le code ${formatCode(created.code)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Aulora", text, url: joinUrl });
      } catch {
        /* partage annulé */
      }
    } else {
      await navigator.clipboard.writeText(`${text} : ${joinUrl}`);
      toast.success("Lien d'invitation copié.");
    }
  };
  return (
    <div className="panel tiers overflow-hidden p-8 text-center sm:p-12">
      <div className="mx-auto flex w-fit items-center gap-2">
        <StatusBadge status="lobby" />
      </div>
      <h2 className="mt-4 text-2xl font-bold">« {draft.title} » est prête</h2>
      <p className="mt-2 text-ink-2">Affichez ce code au tableau. Les étudiants le saisissent sur la page d&apos;accueil d&apos;Aulora.</p>
      <p className="mt-8 font-display text-6xl font-extrabold tracking-[0.06em] tabular sm:text-8xl" data-testid="created-code">
        {formatCode(created.code)}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button variant="outline" icon={<Copy className="h-4 w-4" />} onClick={copy}>
          Copier le code
        </Button>
        <Button variant="outline" icon={<Share2 className="h-4 w-4" />} onClick={share}>
          Partager le lien
        </Button>
        <LinkButton href={`/enseignant/sessions/${created.id}`} icon={<ArrowRight className="h-4 w-4" />}>
          {draft.type === "quiz" ? "Ajouter les questions" : "Ouvrir la salle"}
        </LinkButton>
      </div>
      <p className="mt-6 text-sm text-muted">
        Vous retrouverez cette session dans <Link href="/enseignant/sessions" className="font-semibold underline underline-offset-4">Mes sessions</Link>.
      </p>
    </div>
  );
}
