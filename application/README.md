# Aulora — application web

Application Next.js d'Aulora. La documentation complète est dans le [README principal](../README.md)
et dans le guide PDF (`../documentation/Guide-Complet-Francais.pdf`).

```powershell
npm install
copy .env.example .env.local   # puis remplissez vos valeurs Firebase
npm run dev                    # http://localhost:3000
```

Sans Firebase : `npm run demo`.

## Organisation du code

| Dossier | Contenu |
|---|---|
| `app/` | Routes : `/` (accueil), `/rejoindre`, `/s/[id]` (salle étudiant), `/connexion`, `/enseignant/...` |
| `components/` | `ui/` (boutons, champs, modales, minuteur, anneau de classe, graphiques), `layout/`, `providers/`, `brand/` |
| `modules/` | `quiz/`, `presentation/`, `session/`, `results/` — écrans et composants métier |
| `services/backend/` | Interface `Backend` ; implémentations `firebase.ts` (production) et `demo.ts` (navigateur) |
| `lib/` | Logique pure : `grading.ts`, `quiz.ts`, `timer.ts`, `session.ts`, `code.ts`, `order.ts`, `validation.ts`, `csv.ts` |
| `tests/unit` | Vitest |
| `tests/rules` | Règles Firestore (émulateur) |
| `tests/e2e` | Playwright (ordinateur, tablette, mobile) |
