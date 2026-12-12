"use client";

import { Reorder, useDragControls } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Eye, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button, IconButton } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Input, NumberInput, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { moveItem } from "@/lib/order";
import { MAX_CHOICES, TRUE_FALSE_CHOICES, emptyQuestion, validateQuestion } from "@/lib/quiz";
import type { Question, QuestionType, Session } from "@/lib/types";
import { useQuestions } from "@/modules/session/hooks";
import { QuestionCard } from "./QuestionCard";

type Draft = Omit<Question, "id"> & { id?: string };

export function QuestionEditor({ session }: { session: Session }) {
  const backend = useBackend();
  const toast = useToast();
  const questions = useQuestions(session.id);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [preview, setPreview] = useState<Question | null>(null);
  const [toDelete, setToDelete] = useState<Question | null>(null);
  const [localOrder, setLocalOrder] = useState<Question[] | null>(null);
  const locked = session.status !== "lobby";
  const list = localOrder ?? questions.data ?? [];
  const totalPoints = list.reduce((s, q) => s + q.points, 0);
  const totalTime = list.reduce((s, q) => s + q.timeLimitSec, 0);

  const persistOrder = async (ordered: Question[]) => {
    try {
      await backend.reorderQuestions(session.id, ordered.map((q) => q.id));
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setLocalOrder(null);
    }
  };

  const move = (from: number, to: number) => {
    const ordered = moveItem(list, from, to);
    setLocalOrder(ordered);
    void persistOrder(ordered);
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await backend.deleteQuestion(session.id, toDelete.id);
      const rest = list.filter((q) => q.id !== toDelete.id);
      await backend.reorderQuestions(session.id, rest.map((q) => q.id));
      toast.success("Question supprimée.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setToDelete(null);
    }
  };

  return (
    <section aria-labelledby="questions-title">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="questions-title" className="text-2xl font-bold">
            Questions
          </h2>
          <p className="text-muted">
            {list.length} question{list.length > 1 ? "s" : ""}, {totalPoints} point{totalPoints > 1 ? "s" : ""}, environ {Math.ceil(totalTime / 60)} min
          </p>
        </div>
        {!locked && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing(emptyQuestion("truefalse", list.length))}>
              Vrai / Faux
            </Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing(emptyQuestion("mcq", list.length))}>
              Question QCM
            </Button>
          </div>
        )}
      </div>

      {locked && <p className="mb-4 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">Le quiz a démarré : les questions ne peuvent plus être modifiées.</p>}

      {questions.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          title="Aucune question"
          action={
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing(emptyQuestion("mcq", 0))}>
              Ajouter une question
            </Button>
          }
        >
          Ajoutez des questions QCM ou Vrai / Faux. Vous pourrez les réordonner par glisser-déposer.
        </EmptyState>
      ) : (
        <Reorder.Group axis="y" values={list} onReorder={(v) => !locked && setLocalOrder(v)} className="space-y-3">
          {list.map((q, i) => (
            <QuestionRow
              key={q.id}
              q={q}
              index={i}
              count={list.length}
              locked={locked}
              onDrop={() => localOrder && void persistOrder(localOrder)}
              onMove={move}
              onEdit={() => setEditing(q)}
              onPreview={() => setPreview(q)}
              onDelete={() => setToDelete(q)}
            />
          ))}
        </Reorder.Group>
      )}

      {editing && <QuestionForm session={session} initial={editing} onClose={() => setEditing(null)} />}

      <Modal open={preview != null} onClose={() => setPreview(null)} title="Aperçu côté étudiant" size="md" description="Voici ce que verront les étudiants. La bonne réponse est signalée ici pour vous uniquement.">
        {preview && (
          <div className="rounded-[var(--radius-panel)] bg-bg p-4">
            <QuestionCard
              question={{ ...preview, index: preview.order, correctIndex: null, explanation: null }}
              total={list.length}
              selected={null}
              onSelect={() => {}}
              highlightCorrect={preview.correctIndex}
            />
          </div>
        )}
      </Modal>

      <Modal
        open={toDelete != null}
        onClose={() => setToDelete(null)}
        title="Supprimer cette question ?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              Annuler
            </Button>
            <Button variant="danger" onClick={remove}>
              Supprimer
            </Button>
          </>
        }
      >
        <p className="text-ink-2">« {toDelete?.text} »</p>
      </Modal>
    </section>
  );
}

function QuestionRow({
  q,
  index,
  count,
  locked,
  onDrop,
  onMove,
  onEdit,
  onPreview,
  onDelete,
}: {
  q: Question;
  index: number;
  count: number;
  locked: boolean;
  onDrop: () => void;
  onMove: (from: number, to: number) => void;
  onEdit: () => void;
  onPreview: () => void;
  onDelete: () => void;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={q} dragListener={false} dragControls={controls} onDragEnd={onDrop} className="panel flex items-start gap-3 p-4 sm:p-5" data-testid="question-row">
      {!locked && (
        <button
          type="button"
          aria-label="Glisser pour déplacer"
          onPointerDown={(e) => controls.start(e)}
          className="mt-1 hidden cursor-grab touch-none text-muted hover:text-ink active:cursor-grabbing sm:block"
        >
          <GripVertical className="h-5 w-5" />
        </button>
      )}
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-3 font-display text-sm font-bold">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{q.text}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {q.choices.map((c, i) => (
            <li
              key={i}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm",
                i === q.correctIndex ? "border-success/50 bg-success-soft font-semibold text-success" : "border-line text-ink-2",
              )}
            >
              {i === q.correctIndex && <Check className="h-3.5 w-3.5" aria-label="Bonne réponse" />}
              {c}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">
          {q.type === "mcq" ? "QCM" : "Vrai / Faux"}, {q.points} pt{q.points > 1 ? "s" : ""}, {q.timeLimitSec} s
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
        <IconButton label="Aperçu" onClick={onPreview}>
          <Eye className="h-4 w-4" />
        </IconButton>
        {!locked && (
          <>
            <IconButton label="Monter" disabled={index === 0} onClick={() => onMove(index, index - 1)}>
              <ArrowUp className="h-4 w-4" />
            </IconButton>
            <IconButton label="Descendre" disabled={index === count - 1} onClick={() => onMove(index, index + 1)}>
              <ArrowDown className="h-4 w-4" />
            </IconButton>
            <IconButton label="Modifier" onClick={onEdit}>
              <Pencil className="h-4 w-4" />
            </IconButton>
            <IconButton label="Supprimer" onClick={onDelete} className="hover:text-danger">
              <Trash2 className="h-4 w-4" />
            </IconButton>
          </>
        )}
      </div>
    </Reorder.Item>
  );
}

function QuestionForm({ session, initial, onClose }: { session: Session; initial: Draft; onClose: () => void }) {
  const backend = useBackend();
  const toast = useToast();
  const [q, setQ] = useState<Draft>(initial);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setQ((x) => ({ ...x, [k]: v }));

  const setType = (type: QuestionType) => {
    setQ((x) => ({
      ...x,
      type,
      choices: type === "truefalse" ? [...TRUE_FALSE_CHOICES] : x.type === "truefalse" ? ["", ""] : x.choices,
      correctIndex: 0,
    }));
  };

  const save = async () => {
    const clean = { ...q, text: q.text.trim(), choices: q.choices.map((c) => c.trim()), explanation: q.explanation.trim() };
    const errs = validateQuestion(clean);
    setErrors(errs);
    if (errs.length) return;
    setSaving(true);
    try {
      await backend.saveQuestion(session.id, clean);
      toast.success(initial.id ? "Question modifiée." : "Question ajoutée.");
      onClose();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial.id ? "Modifier la question" : "Nouvelle question"}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} loading={saving}>
            {initial.id ? "Enregistrer" : "Ajouter la question"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Segmented
          label="Type de question"
          value={q.type}
          onChange={setType}
          options={[
            { value: "mcq", label: "QCM" },
            { value: "truefalse", label: "Vrai / Faux" },
          ]}
        />
        <Textarea label="Intitulé" value={q.text} maxLength={500} onChange={(e) => set("text", e.target.value)} placeholder="ex. En quelle année a eu lieu la prise de la Bastille ?" data-autofocus />

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink-2">Réponses — cochez la bonne</legend>
          <ul className="space-y-2">
            {q.choices.map((c, i) => (
              <li key={i} className="flex items-center gap-2">
                <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-line-strong has-[:checked]:border-success has-[:checked]:bg-success-soft">
                  <input type="radio" name="correct" className="sr-only" checked={q.correctIndex === i} onChange={() => set("correctIndex", i)} aria-label={`Bonne réponse : ${c || `réponse ${i + 1}`}`} />
                  {q.correctIndex === i ? <Check className="h-5 w-5 text-success" /> : <span className="font-display font-bold text-muted">{String.fromCharCode(65 + i)}</span>}
                </label>
                {q.type === "truefalse" ? (
                  <span className="flex h-11 flex-1 items-center rounded-[var(--radius-control)] bg-surface-2 px-3.5 font-semibold">{c}</span>
                ) : (
                  <>
                    <Input aria-label={`Réponse ${i + 1}`} value={c} maxLength={160} onChange={(e) => set("choices", q.choices.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Réponse ${i + 1}`} />
                    <IconButton
                      label={`Retirer la réponse ${i + 1}`}
                      disabled={q.choices.length <= 2}
                      onClick={() => {
                        const choices = q.choices.filter((_, j) => j !== i);
                        setQ((x) => ({ ...x, choices, correctIndex: x.correctIndex === i ? 0 : x.correctIndex > i ? x.correctIndex - 1 : x.correctIndex }));
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconButton>
                  </>
                )}
              </li>
            ))}
          </ul>
          {q.type === "mcq" && q.choices.length < MAX_CHOICES && (
            <Button variant="ghost" size="sm" className="mt-2" icon={<Plus className="h-4 w-4" />} onClick={() => set("choices", [...q.choices, ""])}>
              Ajouter une réponse
            </Button>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <NumberInput label="Points" min={1} max={100} value={q.points} onValueChange={(n) => set("points", n)} />
          <NumberInput label="Temps (secondes)" min={5} max={600} step={5} value={q.timeLimitSec} onValueChange={(n) => set("timeLimitSec", n)} />
        </div>
        <Textarea label="Explication" optional value={q.explanation} maxLength={400} onChange={(e) => set("explanation", e.target.value)} hint="Affichée avec la correction, si vous l'activez." />

        {errors.length > 0 && (
          <ul role="alert" className="space-y-1 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
