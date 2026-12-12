# Outils

- `generate_brand.py` — régénère le logo, le favicon et les icônes (`pip install cairosvg pillow`).
- `guide/build_guide.py` — reconstruit `documentation/Guide-Complet-Francais.pdf` à partir de `guide/guide.html`
  (`pip install pillow pypdf reportlab` ; Playwright est déjà dans `application/`).
  Pour rafraîchir les captures : `AULORA_SNAPS=<dossier> npm run test:e2e` dans `application/`,
  puis `python3 build_guide.py <dossier>`.
