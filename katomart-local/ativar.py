"""Promote a locally tested image, cloning the stopped profile. Never remove volumes."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import time
import urllib.request
import uuid

os.chdir(Path(__file__).resolve().parent)

def docker(*args):
    return subprocess.check_output(["docker", *args], encoding="utf-8").strip()

def ready():
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    deadline = time.monotonic()+300
    while time.monotonic()<deadline:
        try:
            with opener.open("http://127.0.0.1:16440/kt-pair", timeout=3) as r:
                if b"kt-call" in r.read():
                    return
        except OSError:
            pass
        time.sleep(2)
    raise RuntimeError("Katomart indisponivel")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tag")
    args=parser.parse_args()
    candidate=json.loads(docker("image","inspect",args.tag))[0]
    labels=candidate["Config"]["Labels"]
    version=labels["org.opencontainers.image.version"]
    sha=labels["kt.appimage.sha256"]
    if (not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+",version)
        or not re.fullmatch("[a-f0-9]{64}",sha)
        or args.tag!=f"kt-candidate:{version}-{candidate['Id'].split(':')[1][:12]}"):
        raise ValueError("Use a tag aprovada pelo candidato.py")
    current=json.loads(docker("inspect",docker("compose","ps","-q","app")))[0]
    mounts={m["Destination"]:m for m in current["Mounts"]}
    source=mounts["/home/kato"]["Name"]
    suffix=uuid.uuid4().hex[:12]
    old="kt-rollback:"+suffix
    profile="kt-profile-"+suffix
    docker("tag",current["Image"],old)
    settings=dict(KT_IMAGE=args.tag,KT_PROFILE=profile,KT_VERSION=version,KT_SHA256=sha)
    if set(settings).intersection(os.environ):
        raise ValueError("Remova variaveis KT de versao do shell")
    env=Path(".env")
    original=env.read_text(encoding="utf-8-sig") if env.exists() else ""
    # Refuse complex dotenv files rather than rewriting credentials or multiline settings.
    if any(line.strip() and not re.fullmatch(r"KT_(IMAGE|PROFILE|VERSION|SHA256|MEDIA_HOSTS)=[\w.,:/-]+",line)
           for line in original.splitlines()):
        raise ValueError("Arquivo .env personalizado. Promova manualmente.")
    def update(values):
        keep=[line for line in original.splitlines() if line.partition("=")[0] not in values]
        return "\n".join(keep+[k+"="+v for k,v in values.items()])+"\n"
    rollback=Path(".rollback-"+suffix+".env")
    rollback.write_text(update(dict(KT_IMAGE=old,KT_PROFILE=source)),encoding="utf-8")
    print("Rollback:",rollback,flush=True)
    def activate(text):
        tmp=Path(".env-"+suffix)
        tmp.write_text(text,encoding="utf-8")
        tmp.replace(env)
        docker("compose","up","-d","--no-build","--force-recreate","app")
        ready()
    docker("compose","stop","app")
    try:
        for path,dest in [("/home/kato",profile),("/kt-key",profile+"_key")]:
            if path not in mounts:
                continue
            docker("volume","create",dest)
            docker("run","--rm","--network","none","--cap-drop","ALL","--security-opt","no-new-privileges",
                   "-v",mounts[path]["Name"]+":/old:ro","-v",dest+":"+path,
                   "--entrypoint","cp",candidate["Id"],"-a","/old/.",path+"/")
        activate(update(settings))
        docker("compose","restart","app")
        ready()
        print("Ativo:",version,"| Reinicio e chaveiro OK")
    except BaseException:
        activate(rollback.read_text(encoding="utf-8"))
        raise

if __name__=="__main__":
    main()
