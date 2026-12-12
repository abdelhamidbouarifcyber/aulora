"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { randomId } from "@/lib/code";
import { MAX_CRITERIA, criteriaTotal } from "@/lib/grading";
import type { Criterion } from "@/lib/types";

export function CriteriaEditor({ criteria, onChange, error }: { criteria: Criterion[]; onChange: (c: Criterion[]) => void; error?: string }) {
  const update = (id: string, patch: Partial<Criterion>) => onChange(criteria.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  return (
    <div>
      <div className="overflow-hidden rounded-[var(--radius-panel)] border border-line">
        <div className="grid grid-cols-[1fr_4.5rem_2.5rem] sm:grid-cols-[1fr_6.5rem_2.5rem] gap-3 border-b border-line bg-surface-2 px-4 py-2.5 text-sm font-semibold text-muted">
          <span>Critère</span>
          <span>Points</span>
          <span className="sr-only">Supprimer</span>
        </div>
        <ul className="divide-y divide-line">
          {criteria.map((c, i) => (
            <li key={c.id} className="grid grid-cols-[1fr_4.5rem_2.5rem] sm:grid-cols-[1fr_6.5rem_2.5rem] items-center gap-3 px-4 py-2.5">
              <input
                aria-label={`Nom du critère ${i + 1}`}
                value={c.label}
                maxLength={60}
                onChange={(e) => update(c.id, { label: e.target.value })}
                className="h-10 w-full rounded-lg border border-transparent bg-transparent px-2 hover:border-line focus:border-sky focus:bg-surface focus:outline-none"
                placeholder="ex. Clarté du discours"
              />
              <input
                aria-label={`Points du critère ${c.label || i + 1}`}
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                value={Number.isFinite(c.maxPoints) ? c.maxPoints : ""}
                onChange={(e) => update(c.id, { maxPoints: e.target.value === "" ? Number.NaN : Number(e.target.value) })}
                className="h-10 w-full rounded-lg border border-line-strong bg-surface px-2 font-display font-bold tabular focus:border-sky focus:outline-none"
              />
              <IconButton label={`Supprimer le critère ${c.label}`} onClick={() => onChange(criteria.filter((x) => x.id !== c.id))} disabled={criteria.length <= 1}>
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between border-t border-line bg-surface-2 px-4 py-3">
          <Button
            variant="ghost"
            size="sm"
            icon={<Plus className="h-4 w-4" />}
            disabled={criteria.length >= MAX_CRITERIA}
            onClick={() => onChange([...criteria, { id: `c_${randomId(6)}`, label: "", maxPoints: 4 }])}
          >
            Ajouter un critère
          </Button>
          <span className="text-sm text-muted">
            Total : <strong className="font-display text-base text-ink tabular">{Number.isFinite(criteriaTotal(criteria)) ? criteriaTotal(criteria) : "—"}</strong> points
          </span>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
