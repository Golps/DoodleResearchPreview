"""Speed release (2026-11-12), applied on top of the live build (main at ac3d259, PR #16). Idempotence is not
attempted: run once on a clean checkout of that commit.
  1. Swaps in the cleaned-up model graphs made by efficiency/optimize_graph.py (same guesses, about a third fewer
     steps). Only the small graph files change; the big .onnx.data weight files and their cached copies are untouched.
  2. Phones: the processor bots run in two workers (S3 alone, S0+S2+B together) so they use two cores. ?lanes=0
     goes back to one worker. The graphics worker is only started when a bot needs it.
Usage: build_fast.py REPO OPT_DIR     (OPT_DIR holds s0.onnx ... s4.onnx from optimize_graph.py)"""
import sys, os, re, gzip, hashlib, json, glob
R, O = sys.argv[1], sys.argv[2]
def read(p): return open(p, encoding="utf-8").read()
def patch(path, pairs):
    s = read(path)
    for a, b in pairs:
        n = s.count(a); assert n == 1, (path, a[:70], n); s = s.replace(a, b)
    open(path, "w", encoding="utf-8").write(s)
APP, WRK, IDX = f"{R}/assets/app-tFdHIbZ4.js", f"{R}/assets/arena.worker-q8test.js", f"{R}/index.html"
OLD = re.search(r'arena\.worker-q8test\.js\?v=([0-9a-f]{10})', read(APP)).group(1)
# ---- 1. model graphs
CHUNK = 16777216
for m in ["s0", "s2", "b", "s3", "s4"]:
    d = f"{R}/models/apple-{m}"; man = f"{d}/vision-q8nbits.onnx"
    old = json.loads(read(man).split("\n", 1)[1])
    raw = open(f"{O}/{m}.onnx", "rb").read(); sha = hashlib.sha256(raw).hexdigest()
    for f in glob.glob(f"{d}/vision-q8nbits.onnx.parts/*.gz"): os.remove(f)
    parts = []
    for i in range(0, len(raw), CHUNK):
        name = f"{sha[:12]}-{i // CHUNK:03d}.gz"; z = gzip.compress(raw[i:i + CHUNK], 9, mtime=0)
        open(f"{d}/vision-q8nbits.onnx.parts/{name}", "wb").write(z)
        parts.append({"url": f"./vision-q8nbits.onnx.parts/{name}", "bytes": len(raw[i:i + CHUNK]), "transferBytes": len(z), "encoding": "gzip"})
    open(man, "w").write("DOODLE-ASSET-PARTS\n" + json.dumps({"bytes": len(raw), "sha256": sha, "parts": parts}, separators=(",", ":")))
    patch(WRK, [(f'"sha256":"{old["sha256"]}"', f'"sha256":"{sha}"')])
    s = read(APP); k = re.findall(r'=%d,(\w+)="%s"' % (old["bytes"], old["sha256"]), s); assert len(k) == 1, (m, k)
    patch(APP, [(f'={old["bytes"]},{k[0]}="{old["sha256"]}"', f'={len(raw)},{k[0]}="{sha}"')])
    print(m, "graph", old["bytes"], "->", len(raw), "bytes,", sum(p["transferBytes"] for p in parts), "to download")
# ---- 2. two processor workers on phones
patch(APP, [
 ('W.__cpu=c;return VE(W,n)},a=mk(0);let c=null;const pick=p=>p&&p.key&&globalThis.__doodleCpuKeys.has(p.key)?c||(c=mk(1)):a;'
  'return{ask(t,p,tr){return t==="unload"?Promise.all([a.ask(t,p,tr),c?c.ask(t,p,tr):null]).then(r=>r[0]):pick(p).ask(t,p,tr)},stop(){return Promise.all([a.stop(),c?c.stop():null]).then(()=>{})}}}',
  'W.__cpu=c;return VE(W,n)};let a=null;const cs=[null,null],L=globalThis.__doodleCpuLanes||{},'
  'pick=p=>p&&p.key&&globalThis.__doodleCpuKeys.has(p.key)?(i=>cs[i]||(cs[i]=mk(i+1)))(L[p.key]?1:0):a||(a=mk(0)),all=()=>[a,...cs].filter(Boolean);'
  'return{ask(t,p,tr){return t==="unload"?Promise.all(all().map(w=>w.ask(t,p,tr))).then(()=>!0):pick(p).ask(t,p,tr)},stop(){return Promise.all(all().map(w=>w.stop())).then(()=>{})}}}'),
])
patch(IDX, [
 ('globalThis.__doodlePhone?["s0","s2","b","s3"]:[]);',
  'globalThis.__doodlePhone?["s0","s2","b","s3"]:[]);globalThis.__doodleCpuLanes=q.get("lanes")==="0"?{}:{s3:1};'),
 ('src[k?1:0]=m0', 'src[k|0]=m0'),
])
# ---- version: a refresh picks up the new build (same scheme as build_cpu.py)
A = f"{R}/assets/"
H = hashlib.sha256(b"".join(open(A + f, "rb").read() for f in ["app-tFdHIbZ4.js", "arena.worker-q8test.js", "memhook-q8test.js", "app-6JNHr-ED.css", "../index.html"])).hexdigest()[:10]
for p, c in ((APP, 1), (WRK, 1), (IDX, 4)):  # index: script, stylesheet, crash-record key (read and write)
    s = read(p); assert s.count(OLD) == c, (p, s.count(OLD)); open(p, "w", encoding="utf-8").write(s.replace(OLD, H))
print("version", OLD, "->", H)
