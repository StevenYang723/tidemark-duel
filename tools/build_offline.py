"""Pack the playable game into a single UTF-8 HTML file with no network dependencies."""
import base64
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
def data_url(path):
    return "data:image/webp;base64," + base64.b64encode(path.read_bytes()).decode("ascii")

css = (root / "style.css").read_text(encoding="utf-8")
css = css.replace("assets/chart.webp", data_url(root / "assets/chart.webp"))
html = (root / "index.html").read_text(encoding="utf-8").replace('<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
art = {p.stem: data_url(p) for p in sorted((root / "assets").glob("*.webp")) if p.stem != "chart"}
scripts = ["window.TIDE_ART=" + json.dumps(art, separators=(",", ":")) + ";"]
for name in re.findall(r'<script defer src="([^"]+)"></script>', html):
    scripts.append((root / name).read_text(encoding="utf-8"))
html = re.sub(r'<script defer src="[^"]+"></script>', "", html)
html = html.replace("</body>", "\n".join("<script>\n" + s + "\n</script>" for s in scripts) + "\n</body>")
(root / "潮痕.html").write_text(html, encoding="utf-8")
