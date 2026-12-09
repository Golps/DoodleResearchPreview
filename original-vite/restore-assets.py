"""Restore Vite inputs from the public build at 36522e8."""
from pathlib import Path
import argparse,gzip,hashlib,json
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("public_build",type=Path)
a=p.parse_args()
base=a.public_build.resolve()
dest=Path(__file__).resolve().parent/"public"
marker=b"DOODLE-ASSET-PARTS\n"
count=0
for folder in ("data","models","runtime","licenses"):
    assert (base/folder).is_dir(),f"Missing {folder} in {base}"
    for f in sorted((base/folder).rglob("*")):
        if not f.is_file() or any(x.endswith(".parts") for x in f.relative_to(base).parts): continue
        assert not f.is_symlink(),f"Unexpected link: {f}"
        b=f.read_bytes()
        out=dest/f.relative_to(base)
        out.parent.mkdir(parents=True,exist_ok=True)
        if b.startswith(marker):
            manifest=json.loads(b[len(marker):])
            digest=hashlib.sha256()
            length=0
            with out.open("wb") as w:
                for part in manifest["parts"]:
                    source=(f.parent/part["url"]).resolve()
                    assert source.is_relative_to(base),source
                    buf=source.read_bytes()
                    if part.get("encoding")=="gzip": buf=gzip.decompress(buf)
                    assert len(buf)==part["bytes"],source
                    w.write(buf);digest.update(buf);length+=len(buf)
            assert length==manifest["bytes"] and digest.hexdigest()==manifest["sha256"],out
            count+=1
        else:
            if f.suffix==".wasm" and b.startswith(b"\x1f\x8b"): b=gzip.decompress(b)
            out.write_bytes(b)
print(f"Restored {count} checksummed split assets")
