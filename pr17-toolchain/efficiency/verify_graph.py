"""Compare a cleaned-up graph with the live one on the 203-image test set: embedding cosine, first-guess agreement, speed.
Usage: verify_graph.py MODEL LIVE.onnx NEW.onnx REPO_DATA_DIR   (run where evalimgs/ lives)"""
import sys, json, gzip, glob, time, numpy as np, onnxruntime as ort
from PIL import Image
m, A, B, REPO = sys.argv[1:5]
CL = ([.48145466, .4578275, .40821073], [.26862954, .26130258, .27577711]); Z = ([0, 0, 0], [1, 1, 1])
CFG = {"s0": (256,) + Z, "s2": (256,) + Z, "b": (224,) + Z, "s3": (256,) + CL, "s4": (256,) + CL}
def vocab(kind):
    meta = json.load(open(f"{REPO}/apple-{m}-{'embeddings' if kind == 'mean' else 'rounds'}.json"))
    raw = b"".join(gzip.decompress(open(p, "rb").read()) for p in sorted(glob.glob(f"{REPO}/apple-{m}-{kind}.i8.parts/*.gz")))
    n = len(meta["items"]); d = meta["dimension"]; bs = meta.get("quantizationBlockSize") or d; nb = d // bs
    sc = np.frombuffer(raw, np.float32, n * nb).reshape(n, nb); v = np.frombuffer(raw, np.int8, n * d, offset=n * nb * 4).reshape(n, nb, bs).astype(np.float32)
    return (v * sc[:, :, None]).reshape(n, d)
s_, mu, sd = CFG[m]
X = np.stack([((np.asarray(Image.open(p).convert("RGB").resize((s_, s_), Image.BICUBIC), np.float32) / 255 - mu) / sd).transpose(2, 0, 1) for p in sorted(glob.glob("evalimgs/*.png"))]).astype(np.float32)
V = vocab("mean"); R = vocab("rounds"); res = {}; ms = {}
for tag, p in (("live", A), ("new", B)):
    so = ort.SessionOptions(); so.intra_op_num_threads = 1; so.log_severity_level = 3
    s = ort.InferenceSession(p, so, providers=["CPUExecutionProvider"]); s.run(None, {"pixel_values": X[:1]})
    t = time.time(); E = np.concatenate([s.run(None, {"pixel_values": X[i:i + 1]})[0] for i in range(len(X))]); ms[tag] = (time.time() - t) / len(X) * 1000
    res[tag] = E / np.linalg.norm(E, axis=1, keepdims=True)
b, E = res["live"], res["new"]; cos = (b * E).sum(1)
f = 100 * ((b @ V.T).argmax(1) == (E @ V.T).argmax(1)).mean(); r = 100 * ((b @ R.T).argmax(1) == (E @ R.T).argmax(1)).mean()
print(f"{m}: cosine mean {cos.mean():.6f} min {cos.min():.6f} | Free Play first guess same {f:.1f}% ({len(V)} words) | Rounds {r:.1f}% | 1-thread ms {ms['live']:.0f} -> {ms['new']:.0f}")
