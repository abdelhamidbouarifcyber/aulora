# Aulora — rapport de tests (version 1)

Date d'exécution : 12 décembre 2026. Environnement : Linux, Node.js 22.23, Next.js 16.5.1, Google Chrome (headless).
Ce rapport ne mentionne comme « réussi » que ce qui a **réellement été exécuté**.

## Synthèse

| Contrôle | Exécuté | Résultat |
|---|---|---|
| Vérification des types TypeScript (`npm run typecheck`) | Oui | ✅ 0 erreur |
| Analyse ESLint (`npm run lint`) | Oui | ✅ 0 erreur, 0 avertissement |
| Tests unitaires et scénarios de sécurité (`npm test`) | Oui | ✅ **68 / 68** réussis (7 fichiers) |
| Tests de bout en bout Playwright (`npm run test:e2e`) | Oui | ✅ **27 / 27** réussis (9 scénarios × 3 écrans) |
| Build de production (`npm run build`) | Oui | ✅ réussi (mode Firebase et mode démo) |
| Tests des règles Firestore (`npm run test:rules`) | **Non** | ⏳ à lancer chez vous (18 tests écrits) |
| Essai avec un vrai projet Firebase | **Non** | ⏳ à faire chez vous (identifiants requis) |

**Échecs restants : aucun** parmi les tests exécutés.

## 1. Tests unitaires — 68 réussis

| Fichier | Tests | Ce qui est vérifié |
|---|---|---|
| `code.test.ts` | 5 | Code à 6 chiffres sans zéro initial (2 000 tirages), bornes, nettoyage de la saisie, nouvel essai en cas de collision, abandon après trop de collisions. |
| `quiz.test.ts` | 10 | Validation des questions QCM / Vrai-Faux (intitulé, doublons, bonne réponse, points, temps), version publique **sans** bonne réponse, notation automatique et conversion sur l'échelle, réponse en double ignorée, absent, ajustement borné, répartition des réponses. |
| `grading.test.ts` | 15 | Pourcentages 50/50 et 70/30 acceptés, total ≠ 100 refusé, valeurs non entières refusées ; critères (vides, doublons, points) ; note bornée au maximum de chaque critère ; notation enseignant, étudiants, combinée 50/50 et 70/30 (16,2 attendu et obtenu) ; auto-évaluation ignorée ; résultat partiel ; ajustement. |
| `order-timer.test.ts` | 10 | Tirage au sort : tous les étudiants, sans doublon, liste d'origine intacte, équité (10 000 tirages) ; ordre manuel ; minuteur : temps restant, pause/reprise sans perte, durée invalide, ajout de temps, affichage mm:ss. |
| `session-flow.test.ts` | 11 | Paramètres de session (titre, durée, date, temps de présentation invalides), pourcentages, prénom/nom ; déroulement complet d'un quiz (démarrage, pause, reprise, correction partagée ou non, question suivante, fin) ; déroulement des présentations (ordre obligatoire, préparation → présentation → questions → étudiant suivant → fin) ; règles d'évaluation (pas d'auto-évaluation, pas d'évaluation avant le passage, pas après la fin). |
| `backend-security.test.ts` | 13 | Scénarios complets sur le service de données (mode démo, mêmes contrôles que les règles) : mauvais mot de passe, e-mail déjà utilisé, mot de passe faible ; visiteur non connecté et autre enseignant bloqués ; 25 sessions = 25 codes uniques ; code inconnu ; actualisation sans doublon ; session terminée fermée ; **une seule réponse par question** ; réponse refusée après la correction ou hors des choix ; non-participant bloqué ; note visible seulement après publication ; évaluation par les pairs : auto-évaluation, doublon, critère inventé, présentateur pas encore passé, session terminée ; étudiant ne pouvant ni noter, ni publier, ni changer les pourcentages. |
| `csv.test.ts` | 4 | CSV compatible Excel (BOM, `;`, virgule décimale), neutralisation des formules (injection CSV), noms de fichiers, messages d'erreur en français. |

## 2. Tests de bout en bout — 27 réussis

Exécutés dans Chrome sur trois tailles d'écran : **ordinateur** (1440 × 900), **tablette** (820 × 1180, tactile),
**mobile** (Pixel 7, 412 × 915, tactile). Durée totale : 2 min 48 s. L'application tourne en mode démo
(un onglet enseignant et un ou deux onglets étudiants dans le même navigateur).

| Scénario | Ordinateur | Tablette | Mobile |
|---|---|---|---|
| Accueil et saisie du code | ✅ | ✅ | ✅ |
| Pages enseignant protégées (5 pages → redirection vers la connexion) | ✅ | ✅ | ✅ |
| Connexion refusée (champ vide, mauvais mot de passe) | ✅ | ✅ | ✅ |
| Inscription, tableau de bord vide, déconnexion | ✅ | ✅ | ✅ |
| Code invalide ou inconnu : message clair | ✅ | ✅ | ✅ |
| **Quiz complet** : assistant, 2 questions, validation, réordonnancement, aperçu, étudiant prêt, réponse unique, correction, pause/reprise, fin, note 13,33/20, export CSV et PDF, publication, note vue par l'étudiant, tableau de bord à jour | ✅ | ✅ | ✅ |
| Actualisation de la page étudiant : même identité, réponse conservée, pas de doublon | ✅ | ✅ | ✅ |
| **Présentations** : ordre aléatoire obligatoire avant validation, minuteur, pause visible côté étudiant, présentateur sans auto-évaluation, évaluations des pairs, notes enseignant, combinée 70/30 (14 et 20 attendus et obtenus), ajustement, publication | ✅ | ✅ | ✅ |
| Aucun défilement horizontal sur 8 pages, menu latéral / barre mobile selon l'écran, modes clair et sombre | ✅ | ✅ | ✅ |

## 3. Build de production

`next build` (Next.js 16.5.1, Turbopack) : compilation, vérification TypeScript et génération des 14 routes réussies,
sans avertissement. Testé sans configuration Firebase (l'application affiche l'écran « Firebase n'est pas encore
configuré ») et en mode démo.

## 4. Tests nécessitant vos identifiants ou l'émulateur Firebase

| Test | Pourquoi il n'a pas été exécuté | Comment le lancer |
|---|---|---|
| **Règles Firestore** — `tests/rules/firestore.rules.test.ts` (18 tests : auto-activation impossible, compte non activé, codes uniques, sessions d'un autre enseignant, pourcentages, bonnes réponses cachées, réponse unique et non modifiable, minuteur expiré, pause, non-participant, inscription dans une session terminée, champs modifiables par l'étudiant, évaluations, notes réservées à l'enseignant, lecture de sa seule note après publication) | Le téléchargement de l'émulateur Firestore était bloqué par le réseau de l'environnement de développement. | Installez Java 11+ (<https://adoptium.net/fr/>), puis dans `application/` : `npm run test:rules` |
| **Service Firebase réel** (`services/backend/firebase.ts`) : connexion, temps réel, calibrage de l'horloge, requêtes « collection group » du tableau de bord | Nécessite un projet Firebase et ses identifiants. | Suivez le guide (chapitres 3 à 6), puis faites la séance d'essai décrite au chapitre 12. |
| Index Firestore | Créés lors du déploiement. | `firebase deploy --only firestore` ; si un message « index manquant » apparaît, suivez le lien de la console. |

Le service Firebase applique les mêmes contrôles que le mode démo testé ci-dessus, mais c'est **le serveur Firebase,
via les règles**, qui fait foi : lancez `npm run test:rules` avant la première utilisation en classe.

## 5. Limites connues

- Identité étudiante liée à l'onglet : fermer l'onglet crée un nouveau participant au retour (l'enseignant peut retirer le doublon).
- Minuteurs synchronisés sur l'horloge du serveur à quelques centaines de millisecondes près ; une marge de 2 s est tolérée pour les réponses envoyées au dernier moment.
- Les évaluations par les pairs bornent chaque critère à son maximum au moment du calcul ; les règles vérifient les critères et le total, pas chaque critère individuellement.
- Pas de test automatisé sur Safari / iOS réel (le scénario mobile utilise Chrome avec un écran de téléphone).
- La vérification de la disponibilité des noms de domaine et de la marque n'a pas été faite (recherche web préliminaire uniquement).

## Reproduire

```powershell
cd application
npm install
npm run check                       # typecheck + lint + tests unitaires + build
npx playwright install chromium     # une seule fois
npm run test:e2e
npm run test:rules                  # Java 11+ requis
```
