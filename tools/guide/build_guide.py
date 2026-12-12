"""Construit documentation/Guide-Complet-Francais.pdf.

Usage (depuis tools/guide) :
    python3 build_guide.py [dossier_captures]
Les captures (PNG) sont produites par les tests de bout en bout :
    AULORA_SNAPS=<dossier> npm run test:e2e   (dans application/)
Dépendances : Python (Pillow, pypdf, reportlab), Node + Playwright (Chrome).
"""
import io, os, re, subprocess, sys
from PIL import Image
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "documentation", "Guide-Complet-Francais.pdf")
ASSETS = os.path.join(HERE, "assets")
NODE_MODULES = os.path.join(ROOT, "application", "node_modules")

def prepare_assets(snaps):
    os.makedirs(ASSETS, exist_ok=True)
    if not snaps or not os.path.isdir(snaps):
        return
    for f in os.listdir(snaps):
        if not f.endswith(".png"):
            continue
        im = Image.open(os.path.join(snaps, f)).convert("RGB")
        if f.startswith("mobile-"):
            im.thumbnail((700, 1500))
        else:
            if im.height > im.width * 1.25:
                im = im.crop((0, 0, im.width, int(im.width * 1.25)))
            im.thumbnail((1600, 1600))
        im.save(os.path.join(ASSETS, f[:-4] + ".jpg"), quality=84, optimize=True)

ARC_OUT = "M54.83 35.42A24 24 0 0 1 9.17 35.42"
ARC_IN = "M46.27 32.64A15 15 0 0 1 17.73 32.64"
LOGOS = {
    "mark": f'<svg class="mark" viewBox="0 0 64 64"><path d="{ARC_OUT}" fill="none" stroke="#55C5F0" stroke-width="6" stroke-linecap="round"/><path d="{ARC_IN}" fill="none" stroke="#EBECF0" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="26" r="8.5" fill="#FF7F2D"/></svg>',
    "big": f'<svg class="big" viewBox="0 0 64 64"><path d="{ARC_OUT}" fill="none" stroke="#55C5F0" stroke-opacity=".3" stroke-width="1.4" stroke-linecap="round"/><path d="{ARC_IN}" fill="none" stroke="#EBECF0" stroke-opacity=".22" stroke-width="1.4" stroke-linecap="round"/><circle cx="32" cy="26" r="8.5" fill="#FF7F2D"/></svg>',
}

def fill(html, pages):
    def img(m):
        name, caption, cls = (m.group(1).split("|") + ["", ""])[:3]
        path = os.path.join("assets", name + ".jpg")
        if not os.path.exists(os.path.join(HERE, path)):
            raise SystemExit(f"Capture manquante : {path}")
        return f'<figure class="{cls}"><img src="{path}" alt=""><figcaption>{caption}</figcaption></figure>'
    html = re.sub(r"\{\{img:([^}]+)\}\}", img, html)
    html = re.sub(r"\{\{logo:(\w+)\}\}", lambda m: LOGOS[m.group(1)], html)
    html = re.sub(r"\{\{pg:(\d+)\}\}", lambda m: str(pages.get(int(m.group(1)), "")), html)
    return html

def render(html, pdf_path):
    tmp = os.path.join(HERE, "_build.html")
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(html)
    env = dict(os.environ, NODE_PATH=NODE_MODULES)
    subprocess.run(["node", os.path.join(HERE, "render.mjs"), "_build.html", pdf_path], cwd=HERE, env=env, check=True)
    os.remove(tmp)

def chapter_pages(pdf_path):
    found = {}
    for i, page in enumerate(PdfReader(pdf_path).pages, start=1):
        for m in re.finditer(r"@@CH(\d+)@@", page.extract_text() or ""):
            found.setdefault(int(m.group(1)), i)
    return found

def stamp(src, dst):
    reader = PdfReader(src)
    writer = PdfWriter()
    total = len(reader.pages)
    for i, page in enumerate(reader.pages, start=1):
        if i > 1:
            buf = io.BytesIO()
            c = canvas.Canvas(buf, pagesize=A4)
            c.setFont("Helvetica", 8)
            c.setFillColorRGB(0.34, 0.40, 0.44)
            c.drawString(18 * 2.8346, 10 * 2.8346, "Aulora — Guide complet")
            c.drawRightString(A4[0] - 18 * 2.8346, 10 * 2.8346, f"{i} / {total}")
            c.setStrokeColorRGB(1, 0.5, 0.18)
            c.setLineWidth(1.2)
            c.line(18 * 2.8346, 14 * 2.8346, 30 * 2.8346, 14 * 2.8346)
            c.save()
            buf.seek(0)
            page.merge_page(PdfReader(buf).pages[0])
        writer.add_page(page)
    writer.add_metadata({"/Title": "Aulora — Guide complet (français)", "/Author": "Aulora", "/Subject": "Installation, utilisation et mise en ligne"})
    with open(dst, "wb") as f:
        writer.write(f)

def main():
    prepare_assets(sys.argv[1] if len(sys.argv) > 1 else None)
    with open(os.path.join(HERE, "guide.html"), encoding="utf-8") as f:
        source = f.read()
    draft = os.path.join(HERE, "_draft.pdf")
    render(fill(source, {}), draft)
    pages = chapter_pages(draft)
    render(fill(source, pages), draft)
    if chapter_pages(draft) != pages:  # la table a pu décaler une page : second passage
        pages = chapter_pages(draft)
        render(fill(source, pages), draft)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    stamp(draft, OUT)
    os.remove(draft)
    print("Chapitres :", pages)
    print("PDF :", OUT, f"({len(PdfReader(OUT).pages)} pages)")

if __name__ == "__main__":
    main()
