# Cloud Functions — non requises pour la version 1

Aulora n'a **pas besoin de Cloud Functions**. Toutes les vérifications importantes sont faites
**côté serveur par les règles de sécurité Firestore** (`firebase/firestore.rules`) :

| Action | Vérifiée par |
|---|---|
| Un étudiant répond une seule fois par question, dans le temps imparti | règle `responses` (identifiant unique + horloge serveur `request.time`) |
| Les bonnes réponses ne sont jamais envoyées aux étudiants | sous-collection `questions` réservée à l'enseignant |
| Aucun étudiant ne peut s'auto-évaluer ni évaluer deux fois | règle `peerEvaluations` |
| Seul l'enseignant propriétaire écrit les notes et publie les résultats | règles `teacherEvaluations` et `results` |
| Un enseignant ne gère que ses propres sessions | `ownsSession()` |
| Les codes de session sont uniques | collection `sessionCodes` (création impossible si le code existe) |

Avantages : aucune facturation « Blaze » obligatoire, aucun secret serveur, aucune clé de
compte de service à protéger. Le calcul des notes (somme des points, pondérations) est fait
dans le navigateur **de l'enseignant**, qui est le seul autorisé à écrire les résultats.

Si une future version a besoin d'un traitement serveur (envoi d'e-mails, statistiques lourdes),
ce dossier accueillera le code des fonctions (`firebase init functions`).
