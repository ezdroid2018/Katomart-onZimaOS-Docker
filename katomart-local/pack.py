"""Add a bootstrap to the build copy only. Preserve every original JS/JSC module."""
import hashlib, json, struct, shutil
from pathlib import Path

path = Path("/app/resources/app.asar")
temp = path.with_suffix(".build")
with path.open("rb") as src, temp.open("xb") as out:
    _, size, _, length = struct.unpack("<IIII", src.read(16))
    tree = json.loads(src.read(length))
    files = tree["files"]
    start = 8 + size
    end = path.stat().st_size - start
    old = files["package.json"]
    src.seek(start + int(old["offset"]))
    meta = json.loads(src.read(old["size"]))
    assert meta["main"] == "dist-electron/main.js" and meta["version"] == "16.8.0"
    meta["main"] = "kt-local.cjs"
    extra = {
        "package.json": json.dumps(meta).encode(),
        "kt-local.cjs": b"require('/opt/adapter.cjs');require('./dist-electron/main.js');"
    }
    for name, data in extra.items():
        digest = hashlib.sha256(data).hexdigest()
        assert len(data)<4194304
        files[name] = dict(offset=str(end), size=len(data),
            integrity=dict(algorithm="SHA256",hash=digest,blockSize=4194304,blocks=[digest]))
        end += len(data)
    header = json.dumps(tree,separators=(",",":")).encode()
    padded = header + bytes(-len(header)%4)
    out.write(struct.pack("<IIII",4,len(padded)+8,len(padded)+4,len(header)))
    out.write(padded)
    src.seek(start)
    shutil.copyfileobj(src,out)
    for data in extra.values():
        out.write(data)
temp.replace(path)
