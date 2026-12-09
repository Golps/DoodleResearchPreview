"""Rebuild a full file from the repo's DOODLE-ASSET-PARTS manifest and its .gz parts, and check its SHA-256.
Usage: python3 reassemble_parts.py MANIFEST OUT
  e.g. python3 reassemble_parts.py REPO/models/apple-s0/vision-q8nbits.onnx s0.onnx
       python3 reassemble_parts.py REPO/models/apple-s0/vision-q8nbits.onnx.data s0.onnx.data"""
import sys, os, gzip, json, hashlib
man, out = sys.argv[1], sys.argv[2]
head, body = open(man, encoding="utf-8").read().split("\n", 1)
assert head == "DOODLE-ASSET-PARTS", f"{man} is not a parts manifest"
m = json.loads(body); base = os.path.dirname(man); h = hashlib.sha256(); n = 0
with open(out, "wb") as f:
    for p in m["parts"]:
        raw = open(os.path.join(base, p["url"]), "rb").read()
        if p.get("encoding") == "gzip": raw = gzip.decompress(raw)
        assert len(raw) == p["bytes"], (p["url"], len(raw), p["bytes"])
        f.write(raw); h.update(raw); n += len(raw)
assert n == m["bytes"] and h.hexdigest() == m["sha256"], "size or checksum mismatch"
print(f"{out}: {n} bytes, sha256 ok")
