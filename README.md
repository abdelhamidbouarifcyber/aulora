# Aulora

**La classe prend la parole.** Aulora est une application web pour animer deux moments forts du cours :

- **Quiz** en direct (QCM et Vrai / Faux), corrigés automatiquement ;
- **Présentations** orales avec ordre de passage, minuteur géant et notation par l'enseignant, par les camarades ou combinée.

Les étudiants rejoignent avec un **code à 6 chiffres**, leur prénom et leur nom : aucun compte, aucune installation.

> Le nom vient du latin *aula* (la salle de classe) et *aurora* (l'aube) : la classe au moment où une idée apparaît.
> Voir [`branding/brand-guidelines.md`](branding/brand-guidelines.md).

📘 **Débutant ? Suivez le guide PDF pas à pas : [`documentation/Guide-Complet-Francais.pdf`](documentation/Guide-Complet-Francais.pdf).**

---

## Contenu du dossier

```text
Aulora/
├── application/              Application Next.js (le site)
│   ├── app/                  Pages (accueil, rejoindre, espace enseignant, salle étudiant)
│   ├── components/           Interface réutilisable (boutons, minuteur, anneau de classe…)
│   ├── modules/              Fonctionnalités : quiz, présentation, session, résultats
│   ├── services/backend/     Accès aux données : Firebase (production) et mode démo
│   ├── lib/                  Logique pure et testée : notation, minuteur, codes, ordre…
│   ├── firebase/             Lecture de la configuration Firebase
│   ├── public/               Logo et icônes
│   ├── tests/                Tests unitaires, règles Firestore, bout en bout (Playwright)
│   ├── scripts/              Lancement du mode démo et du serveur de test
│   └── .env.example          Modèle de configuration
├── firebase/
│   ├── firestore.rules       Règles de sécurité (côté serveur)
│   ├── firestore.indexes.json
│   └── functions/README.md   Pourquoi aucune Cloud Function n'est nécessaire
├── firebase.json             Configuration du Firebase CLI (règles + index)
├── branding/                 Logo SVG/PNG, favicon, icônes, guide de marque
├── documentation/
│   ├── Guide-Complet-Francais.pdf
│   └── Testing-Report.md
├── tools/generate_brand.py   Régénère les fichiers du logo
├── .env.example
└── README.md
```

## Démarrage rapide (Windows, PowerShell)

Prérequis : [Node.js (version LTS)](https://nodejs.org/fr/download), [Git](https://git-scm.com/downloads), [VS Code](https://code.visualstudio.com/).

```powershell
cd "$HOME\Documents\Aulora\application"
npm install
copy .env.example .env.local      # puis collez vos valeurs Firebase dans .env.local
npm run dev
```

Ouvrez <http://localhost:3000>.

**Essayer sans Firebase :** `npm run demo` (ou le bouton « Essayer en mode démo » affiché quand Firebase n'est pas
configuré). Les données restent dans le navigateur ; ce mode ne convient pas à une vraie classe.

## Configuration Firebase (résumé)

1. Créez un projet sur <https://console.firebase.google.com>.
2. Ajoutez une **application Web** et copiez sa configuration dans `application/.env.local`.
3. **Authentication** → activez **Adresse e-mail/Mot de passe** et **Anonyme**.
4. **Firestore Database** → créez la base (mode production, région `europe-west1` par exemple).
5. Déployez règles et index depuis le dossier `Aulora` :
   ```powershell
   npm install -g firebase-tools
   firebase login
   firebase use --add            # choisissez votre projet
   firebase deploy --only firestore
   ```
6. **Premier compte enseignant** : sur `/connexion`, onglet « Créer un compte ». L'application affiche votre UID.
   Dans Firestore, créez la collection `teachers`, un document dont l'ID est cet UID, avec le champ
   `active` (booléen) = `true`. Aucun mot de passe n'est écrit dans le code.

Tout est détaillé, avec illustrations, dans les chapitres 3 à 5 du guide.

## Scripts

| Commande (dans `application/`) | Effet |
|---|---|
| `npm run dev` | Serveur de développement sur http://localhost:3000 |
| `npm run demo` | Même chose, en mode démonstration (sans Firebase) |
| `npm run build` puis `npm start` | Version de production locale |
| `npm run lint` / `npm run typecheck` | Qualité du code |
| `npm test` | Tests unitaires (Vitest) |
| `npm run test:e2e` | Tests de bout en bout sur ordinateur, tablette et mobile (Playwright ; lancez d'abord `npx playwright install chromium`) |
| `npm run test:rules` | Tests des règles Firestore dans l'émulateur (Java 11+ requis) |
| `npm run check` | Typecheck + lint + tests + build |

Résultats des tests exécutés : [`documentation/Testing-Report.md`](documentation/Testing-Report.md).

## Sécurité

- **Enseignants** : Firebase Authentication (e-mail/mot de passe). Un compte n'obtient le rôle enseignant que
  lorsque le document `teachers/{uid}` porte `active: true`, ce qui se fait uniquement dans la console.
- **Étudiants** : connexion anonyme Firebase, limitée à l'onglet du navigateur (une identité distincte de
  celle de l'enseignant, même sur le même ordinateur).
- **Règles Firestore** (vérifiées par le serveur, pas par le navigateur) :
  - les bonnes réponses sont dans une sous-collection lisible par l'enseignant seul ; la question en cours est
    copiée dans la session **sans** la réponse ;
  - une réponse par étudiant et par question, refusée après la fin du minuteur (horloge du serveur) ;
  - aucune auto-évaluation, une seule évaluation par camarade, uniquement avec les critères définis ;
  - notes de l'enseignant et résultats : écriture réservée à l'enseignant propriétaire ;
  - un étudiant ne lit que **sa** note, et seulement après publication ;
  - un enseignant ne voit et ne modifie que ses propres sessions.
- Aucune clé de compte de service, aucun secret dans le dépôt. Les valeurs `NEXT_PUBLIC_FIREBASE_*` ne sont pas
  secrètes (elles identifient le projet).

## Choix techniques

- **Next.js 16** (App Router) + React 19 + TypeScript, **Tailwind CSS 4**, **Framer Motion**, **Lucide**.
- **Firebase 12** : Authentication + Cloud Firestore (temps réel). Pas de Cloud Functions : les contrôles sont faits
  par les règles, et le calcul des notes est fait dans le navigateur de l'enseignant, seul autorisé à écrire les
  résultats. Pas de forfait payant obligatoire.
- Exports **CSV** (format Excel français : `;`, virgule décimale) et **PDF** (jsPDF) générés dans le navigateur.
- Polices auto-hébergées (Bricolage Grotesque, Atkinson Hyperlegible Next) : aucun appel à un service tiers.
- Compatible **Vercel** sans configuration particulière.

## Limites connues (version 1)

- Les règles Firestore et le service Firebase n'ont pas pu être exécutés contre un vrai projet ni contre
  l'émulateur pendant le développement (voir le rapport de tests) : lancez `npm run test:rules` puis faites une
  séance d'essai avant d'utiliser Aulora avec une classe.
- L'identité étudiante dure le temps de l'onglet : un étudiant qui ferme l'onglet puis revient apparaît comme un
  nouveau participant (l'enseignant peut retirer le doublon).
- Les minuteurs se calent sur l'horloge du serveur Firebase à quelques centaines de millisecondes près.
- Les notes d'un quiz sont calculées pour les étudiants présents dans la liste au moment de la validation.

## Mise en ligne

GitHub, Vercel et nom de domaine : chapitres 9 à 11 du guide. En bref : poussez le dossier sur un dépôt **privé**,
importez-le dans Vercel en choisissant **`application`** comme *Root Directory*, ajoutez les variables
`NEXT_PUBLIC_FIREBASE_*`, déployez, puis ajoutez le domaine Vercel (et votre domaine personnalisé) dans
**Firebase → Authentication → Paramètres → Domaines autorisés**.
