"""Check the pinned AMD64 AppImage and print its SquashFS offset; never execute it."""
import argparse
import hashlib
import re
import struct
import sys
from pathlib import Path

SHA256 = "0a792dbd36f6ee4b13ad2fc2bbe621879d57111c282b1613c2551998533e528a"


def inspect(path: Path, sha256: str = SHA256) -> int:
    with path.open("rb") as file:
        head = file.read(4 * 1024 * 1024)
        if len(head) < 64 or head[:7] != b"\x7fELF\x02\x01\x01" or head[8:11] != b"AI\x02":
            raise ValueError("esperado AppImage tipo 2 com ELF Linux de 64 bits")
        machine = struct.unpack_from("<H", head, 18)[0]
        if machine != 62:
            raise ValueError(f"esperado x86-64/amd64 (ELF 62); recebido ELF {machine}")
        offset = file.tell()
        file.seek(0)
        if hashlib.file_digest(file, "sha256").hexdigest() != sha256.lower():
            raise ValueError("SHA-256 diferente do AppImage x86-64 esperado")
        file.seek(0, 2)
        size = file.tell()
    matches = []
    for match in re.finditer(b"hsqs", head):
        pos = match.start()
        if pos + 96 > offset:
            continue
        block_size = struct.unpack_from("<I", head, pos + 12)[0]
        major, minor = struct.unpack_from("<HH", head, pos + 28)
        bytes_used = struct.unpack_from("<Q", head, pos + 40)[0]
        if (major, minor) == (4, 0) and block_size in (65536, 131072, 262144, 1048576) and 96 <= bytes_used <= size - pos:
            matches.append(pos)
    if len(matches) != 1:
        raise ValueError("não foi possível identificar um único SquashFS válido")
    return matches[0]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("image", type=Path)
    parser.add_argument("--sha256", default=SHA256)
    args = parser.parse_args()
    try:
        print(inspect(args.image, args.sha256))
    except (OSError, ValueError) as exc:
        sys.exit(f"AppImage inválido: {exc}")
