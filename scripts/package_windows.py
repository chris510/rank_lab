"""Build a Windows x64 pilot ZIP with the notices for linked Go modules."""

import os
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
ENV = dict(os.environ, GOOS="windows", GOARCH="amd64", CGO_ENABLED="0")


def go(*args):
    return subprocess.check_output(["go", *args], cwd=ROOT, env=ENV, text=True).strip()


def notices():
    goroot = Path(go("env", "GOROOT"))
    yield "Go " + go("env", "GOVERSION"), [goroot / "LICENSE", goroot / "PATENTS"]
    template = "{{if .Module}}{{if not .Module.Main}}{{.Module.Path}}@{{.Module.Version}} {{.Module.Dir}}{{end}}{{end}}"
    modules = set(go("list", "-deps", "-f", template, ".").splitlines())
    for line in sorted(modules - {""}):
        name, directory = line.split(" ", 1)
        files = sorted(p for p in Path(directory).iterdir() if p.is_file() and
                       any(word in p.name.upper() for word in ("LICENSE", "NOTICE", "COPYING")))
        if not files:
            raise RuntimeError("Check license for " + name)
        yield name, files


def package():
    archive = ROOT / "dist" / "RankLab-v0.2.0-windows-x64.zip"
    archive.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        binary = Path(tmp) / "RankLab.exe"
        go("build", "-buildvcs=false", "-trimpath", "-ldflags=-s -w", "-o", str(binary), ".")
        licenses = []
        for module, paths in notices():
            for path in paths:
                licenses.extend([module + " / " + path.name, path.read_text(encoding="utf-8")])
        with ZipFile(archive, "w", compression=ZIP_DEFLATED) as bundle:
            bundle.write(binary, binary.name)
            bundle.writestr("THIRD-PARTY-NOTICES.txt", "\n\n".join(licenses))
            bundle.write(ROOT / "docs" / "windows-pilot.txt", "START-HERE.txt")
    print(archive)


if __name__ == "__main__":
    package()
