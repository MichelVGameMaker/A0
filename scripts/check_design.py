"""Contrôle statique A0. Exécuter avec Python 3.10+ depuis tout répertoire."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
errors = []
def read(path):
    return (ROOT / path).read_text(encoding="utf-8")

def check(condition, message):
    if not condition:
        errors.append(message)

html = read("index.html")
worker = read("sw.js")
version = re.search(r"CACHE_VERSION = '(v[0-9]+)'", worker)
check(version and f'id="appVersion">{version[1]}</span>' in html,
      "Synchroniser appVersion dans Réglages avec CACHE_VERSION dans sw.js")
assets = re.findall(r'(?:src|href)="([\w./-]+\.(?:css|js)(?:\?v=\d+)?)"', html)
check(len(assets) > 0, "Aucune ressource trouvée")
core = worker.split("const ASSETS")[0]
files = {"index.html": html}
for url in assets:
    path = url.split("?")[0]
    check("'./" + url + "'" in core, f"Cache incomplet ou version différente pour {url}")
    files[path] = read(path)

css = {}
for path, source in files.items():
    if path.endswith(".css"):
        source = re.sub(r"/\*.*?\*/", "", source, flags=re.S)
        css[path] = source
        # Les valeurs brutes sont déclarées dans la palette commune.
        if path == "style.css":
            source = re.sub(r":root\s*\{[^}]*\}", "", source, count=1)
        for decl in re.finditer(r"([\w-]+)\s*:\s*([^;{}]+)(?=[;}])", source):
            prop, value = decl.groups()
            where = f"{path} · {prop} {value.strip()}"
            check(not re.search(r"#[a-f\d]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(\s*(?!\s*var\()(?=\d)", value, re.I),
                  where + " — couleur hors palette")
            if prop in ("font","font-size","font-weight"):
                check(not re.search(r"[\d.]+(?:px|rem|em|vw|pt)\b|\b[1-9]00\b",value),
                      where + " — utiliser un rôle typographique")
    else:
        check(not re.search(r"\.style\.(?:color|backgroundColor|fontSize|fontWeight)\s*=\s*['\"](?:#|\d|rgb|hsl)", source),
              f"{path} — style direct dans le script")
    check(not re.search(r"\bbtn(?:\.|\s+)(?:tiny|small|ghost|primary|cta)\b",source),
          f"{path} — ancienne variante de bouton")
    check(not re.search(r"variant:\s*['\"](?:ghost|primary)['\"]",source),
          f"{path} — ancien rôle dans l’éditeur")

all_css = "\n".join(css.values())
defined = set(re.findall(r"(--[\w-]+)\s*:",all_css))
required = set(re.findall(r"var\(\s*(--[\w-]+)\s*\)",all_css))
generated = {"--lucide-"+name for name in re.findall(r"\['([\w-]+)','\w+','#",files["components/lucide.js"])}
for key in sorted(required - defined - generated):
    errors.append("Variable CSS non définie " + key)
for key, value in {"control-h":"44px","control-gap":"2px","disc-size":"20px","fs-control":"15px",
                   "fs-set":"16px","fs-set-history":"13px","fs-set-meta":"14px"}.items():
    check(re.search(r"--"+key+r":\s*"+value+r"\s*;", css["style.css"]), f"Charte modifiée — {key} attendu à {value}")
for tag in re.findall(r"<button\b[^>]*>",html):
    classes = re.search(r'class="([^"]+)"',tag)
    if classes and "btn" in (names := classes[1].split()):
        check(len(set(names) & {"major","minor","danger","icon-action"}) == 1, "Rôle de bouton ambigu " + tag)
if errors:
    raise SystemExit("\n".join(errors))
print(f"A0 · {len(files)} fichiers contrôlés, {len(defined)} variables CSS, cache cohérent.")
