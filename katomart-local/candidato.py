"""Build and verify a local candidate. Never touches the running app or its profile."""
import argparse
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.request

HERE = Path(__file__).resolve().parent

def run(*args, capture=False, env=None):
    return subprocess.run(args, cwd=HERE, check=True, env=env, text=True,
                          stdout=subprocess.PIPE if capture else None).stdout

def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("version")
    p.add_argument("sha256", help="SHA-256 esperado da distribuição autorizada")
    p.add_argument("--verify-only", action="store_true")
    a = p.parse_args()
    digest = a.sha256.lower()
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", a.version) or not re.fullmatch(r"[a-f0-9]{64}", digest):
        p.error("Versão ou SHA-256 inválido")
    app = HERE.parent / f"Katomart-{a.version}-linux-x86_64.AppImage"
    with app.open("rb") as src:
        if hashlib.file_digest(src, "sha256").hexdigest() != digest:
            p.error("SHA-256 divergente")
    if a.verify_only:
        print("SHA-256 OK")
        return
    run("node", "--test", "operations.test.cjs")
    run("node", "-e", "require.resolve('playwright')")
    run("docker", "build", "--platform=linux/amd64", "-f", "Dockerfile",
        "--build-arg", "KT_VERSION="+a.version, "--build-arg", "KT_SHA256="+digest,
        "-t", "kt-candidate:testing", "..")
    image = run("docker","image","inspect","kt-candidate:testing","--format","{{.Id}}",capture=True).strip()
    sample = HERE / "cursos" / "Estudo de luz"
    cid = run("docker","run","--rm","-d","--init","--cap-drop=ALL","--security-opt=no-new-privileges",
              "--shm-size=512m","--name","kt-lab","-e","KT_LAB=1","-p","127.0.0.1:16441:8080",
              "--mount",f"type=bind,source={sample},target=/cursos/Estudo de luz,readonly",image,capture=True).strip()
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        deadline = time.monotonic()+240
        while time.monotonic()<deadline:
            try:
                with opener.open("http://127.0.0.1:16441/kt-pair", timeout=3) as response:
                    if response.status==200:
                        break
            except (OSError, ConnectionError):
                pass
            time.sleep(2)
        else:
            raise RuntimeError("Katomart não iniciou na porta de teste")
        run("node","teste.cjs",env={**os.environ,"KT_EXPECT_VERSION":a.version})
        tag="kt-candidate:"+a.version+"-"+image.split(":")[1][:12]
        run("docker","tag",image,tag)
        print("Testes concluídos. Imagem local",tag,flush=True)
    finally:
        subprocess.run(["docker","stop",cid],check=False)

if __name__ == "__main__":
    main()
