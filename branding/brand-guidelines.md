# Aulora — guide de marque (version 1)

## Le nom

**Aulora** (prononcer *o-LO-ra*) réunit deux mots latins :

- **aula** — la salle de classe, l'amphithéâtre, le lieu où l'on se réunit pour apprendre ;
- **aurora** — l'aube, le moment où la lumière arrive.

Aulora, c'est *la classe au lever du jour* : l'instant où une idée apparaît et où chacun prend la parole.
Le nom est court (3 syllabes), se lit de la même façon en français, en anglais, en espagnol et en arabe
(أولورا), et ne se limite ni aux votes ni aux quiz : il peut porter tout un écosystème éducatif.

**Pistes étudiées puis écartées** (recherche préliminaire en ligne, décembre 2026) :

| Piste | Pourquoi écartée |
|---|---|
| Halqa (le cercle d'étude, la halqa de Jemaa el-Fna) | Très utilisée par des applications d'enseignement religieux ; trop d'homonymes. |
| Aulio | Nom déjà utilisé par une application audio (Aulio Studio). |
| Orivo, Kivora | Proches de marques existantes (Orviom, Kikora) ; histoire moins forte. |

> **Important.** Aucune marque « Aulora » n'est apparue dans nos recherches, mais des noms proches existent
> (Aurora, Alora, Aula). Cette recherche n'est **pas** une vérification juridique. Avant tout lancement
> commercial, faites une recherche d'antériorité (OMPIC au Maroc, EUIPO, USPTO/WIPO) et vérifiez les noms de
> domaine chez un registraire (aulora.ma, aulora.app, aulora.com) : leur disponibilité n'a pas été vérifiée.

## Le logo

![Logo Aulora](logo.png)

**Concept : « l'aube dans l'amphithéâtre ».** Deux gradins en arc (la classe, vue depuis l'estrade) et un soleil
orange qui se lève au centre. Le soleil est à la fois l'idée qui émerge, l'étudiant qui prend la parole et la
progression. Les arcs rappellent aussi un sourire bienveillant : la classe qui écoute.

- Aucun mot, aucune lettre, aucune initiale.
- Lisible dès 16 × 16 px (favicon).
- Construit sur une grille de 64 × 64 : arcs de rayon 24 et 15, trait de 6, soleil de rayon 8,5.

### Fichiers

| Fichier | Usage |
|---|---|
| `logo.svg` / `logo.png` | Fond clair (arc extérieur bleu nuit, arc intérieur bleu ciel). |
| `logo-dark.svg` / `logo-dark.png` | Fond sombre (arc extérieur bleu ciel, arc intérieur gris clair). |
| `app-icon.svg` / `app-icon-1024.png` | Icône d'application : marque sur carré arrondi bleu nuit. |
| `favicon/favicon.ico`, `favicon-16/32/48.png`, `favicon.svg` | Onglet du navigateur. |
| `favicon/apple-touch-icon.png` (180 px) | Écran d'accueil iPhone / iPad. |
| `favicon/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Android et application web installable. |

Les fichiers sont régénérables avec `python3 tools/generate_brand.py` (nécessite `cairosvg` et `Pillow`).

### Règles d'usage

- Zone de protection : laisser autour du logo un espace au moins égal au rayon du soleil.
- Taille minimale : 16 px (écran), 8 mm (impression).
- Ne pas déformer, ne pas faire pivoter, ne pas changer les couleurs du soleil (toujours orange #FF7F2D).
- Ne pas ajouter d'ombre, de contour ou de dégradé sur la marque.
- Sur photo, poser le logo sur un aplat (carré arrondi bleu nuit).

## Couleurs

| Nom | Hex | Rôle |
|---|---|---|
| Noir | `#000000` | Texte principal (mode clair), fond (mode sombre). |
| Bleu nuit | `#223D4D` | Structure : navigation, en-têtes, sélection, arc extérieur du logo. |
| Orange | `#FF7F2D` | **Action principale** (boutons, minuteurs, soleil). Texte **noir** dessus (contraste 8:1). |
| Gris clair | `#EBECF0` | Fond des pages (mode clair), texte (mode sombre). |
| Bleu ciel | `#55C5F0` | **Le direct** : présence, « prêt », éléments en temps réel, focus clavier. |

Couleurs de service : succès `#17835A`, alerte `#9A5B00`, erreur `#C62F2F` (variantes claires en mode sombre).

Règle simple : **l'orange invite à agir, le bleu ciel montre ce qui se passe maintenant.**
Ne jamais écrire du texte blanc sur l'orange, ni du texte orange sur fond blanc (contraste insuffisant).

## Typographie

| Rôle | Police | Pourquoi |
|---|---|---|
| Titres, chiffres, codes, minuteurs | **Bricolage Grotesque** (variable) | Caractère chaleureux et affirmé, chiffres larges et lisibles au tableau. |
| Texte courant, formulaires | **Atkinson Hyperlegible Next** | Conçue pour la lisibilité (Braille Institute) : idéale pour des élèves de tous niveaux. |

Les deux polices sont libres (SIL Open Font License) et intégrées au projet via Fontsource : aucune requête vers un
service externe. Les chiffres des minuteurs et des notes utilisent des chasses fixes (*tabular numbers*).

## Ton et vocabulaire

- Français simple, phrases courtes, verbes d'action : « Créer la session », « Valider ma réponse ».
- Le même mot du bouton au message : « Publier » → « Notes publiées ».
- Les erreurs disent ce qui s'est passé et comment corriger, sans s'excuser.
- On parle d'**étudiants** et d'**enseignant**, de **session**, de **code**.

## Domaines (exemples)

`aulora.ma`, `aulora.app`, `aulora.com` — **disponibilité à vérifier** avant achat (voir le guide, chapitre 11).
