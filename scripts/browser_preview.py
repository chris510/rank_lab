"""Write a standalone browser build to a fresh directory."""
from pathlib import Path
import shutil
import sys

source = Path(__file__).resolve().parents[1] / "web"
target = Path(sys.argv[1])
target.mkdir(parents=True, exist_ok=True)
for asset in source.iterdir():
    if asset.suffix not in {".mjs", ".js", ".html", ".css", ".svg"}:
        continue
    if asset.name == "index.html":
        page = asset.read_text(encoding="utf-8")
        assert page.count('__TOKEN__') == 1
        page = page.replace('name="token" content="__TOKEN__"', 'name="storage" content="browser"')
        (target / asset.name).write_text(page, encoding="utf-8")
    else:
        shutil.copyfile(asset, target / asset.name)
