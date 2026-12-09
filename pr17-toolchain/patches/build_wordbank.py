"""Re-apply the Free Play word bank expansion (PR #9) to the app bundle: the word list (V0) and alias map (U0).
The build scripts regenerate assets/app-*.js from the PR #1 bundle, which predates the expansion, so this must run
after them. The data/ files already hold the new vectors; this only restores the app-side word list. Idempotent.
Usage: build_wordbank.py REPO [WORDBANK_DIR]"""
import sys, json, glob
from pathlib import Path
R = sys.argv[1]; W = sys.argv[2] if len(sys.argv) > 2 else str(Path(__file__).resolve().parents[1] / "wordbank")
words = json.load(open(W + "/wordlist-final.json")); NL = [o["label"] for o in words]
bank = [i["label"] for i in json.load(open(R + "/data/apple-s0-embeddings.json"))["items"]]
app = glob.glob(R + "/assets/app-*.js")[0]; s = open(app, encoding="utf-8").read()
i = s.index('V0=["cat"'); j = s.index(']', i)
cur = json.loads(s[i + 3:j + 1])
if cur == bank:
    print("wordbank already applied"); sys.exit(0)
assert cur + NL == bank, ("bank order differs from app list + new words", len(cur), len(NL), len(bank))
s = s[:j] + "".join("," + json.dumps(w) for w in NL) + s[j:]
new_alias = {a: o["label"] for o in words for a in o["aliases"]}
k = s.index('},U0=rce')
s = s[:k] + "".join("," + json.dumps(a) + ":" + json.dumps(l) for a, l in sorted(new_alias.items())) + s[k:]
open(app, "w", encoding="utf-8").write(s)
print("wordbank applied:", len(cur) + len(NL), "labels,", len(new_alias), "new aliases")
