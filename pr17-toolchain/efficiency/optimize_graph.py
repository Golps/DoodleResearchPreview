"""Lossless graph cleanup for the shipped 8-bit MatMulNBits models.
  1. Depthwise/patch Conv and Gemm weights stored as int8 + DequantizeLinear are expanded once, offline, to fp32
     (stored inside the graph file), so they are no longer re-expanded on every guess.
  2. GELU written as Div/Erf/Add/Mul/Mul becomes one Gelu node (com.microsoft).
  3. Transpose pairs left around a GELU by the 1x1-conv repack are removed (GELU runs channel-last).
The external weight file (<m>.onnx.data) is not touched, so browsers keep their cached copy.
Usage: optimize_graph.py IN.onnx OUT.onnx   (IN's .data file must sit next to it; only the graph is rewritten)"""
import sys, onnx, numpy as np
from onnx import numpy_helper as nh, helper
src, dst = sys.argv[1], sys.argv[2]
import os
model = onnx.load(src, load_external_data=False); g = model.graph
base = os.path.dirname(os.path.abspath(src))
init = {t.name: t for t in g.initializer}
def arr(name):
    t = init[name]
    if t.external_data:
        onnx.external_data_helper.load_external_data_for_tensor(t2 := onnx.TensorProto.FromString(t.SerializeToString()), base)
        return nh.to_array(t2)
    return nh.to_array(t)
def consumers():
    c = {}
    for n in g.node:
        for i in n.input: c.setdefault(i, []).append(n)
    return c
outs = {o.name for o in g.output}
n0 = len(g.node)
# 1. fold constant DequantizeLinear
folded = 0; keep = []
for n in g.node:
    if n.op_type == "DequantizeLinear" and all(i in init for i in n.input if i):
        x = arr(n.input[0]); s = arr(n.input[1]).astype(np.float32)
        z = arr(n.input[2]) if len(n.input) > 2 and n.input[2] else np.zeros(s.shape, x.dtype)
        axis = next((a.i for a in n.attribute if a.name == "axis"), 1)
        if s.ndim == 1 and s.size > 1:
            shp = [1] * x.ndim; shp[axis] = -1; s = s.reshape(shp); z = z.reshape(shp)
        w = ((x.astype(np.int32) - z.astype(np.int32)).astype(np.float32) * s).astype(np.float32)
        g.initializer.append(nh.from_array(w, n.output[0])); folded += 1
    else: keep.append(n)
del g.node[:]; g.node.extend(keep)
# 2. fuse GELU
init = {t.name: t for t in g.initializer}
def const(name, val):
    t = init.get(name)
    return t is not None and not t.external_data and int(np.prod(t.dims or [1])) == 1 and abs(float(nh.to_array(t).reshape(-1)[0]) - val) < 1e-4
cons = consumers(); drop = set(); gelus = []; fused = 0
def only(name):
    c = cons.get(name, []); return c[0] if len(c) == 1 and name not in outs else None
for n in g.node:
    if n.op_type != "Erf": continue
    prod = {o: m for m in g.node for o in m.output} if not fused else prod
    d = prod.get(n.input[0])
    if not d or d.op_type != "Div" or not const(d.input[1], 2 ** 0.5) or only(d.output[0]) is not n: continue
    x = d.input[0]
    a = only(n.output[0])
    if not a or a.op_type != "Add" or not any(const(i, 1.0) for i in a.input): continue
    h = only(a.output[0])
    if not h or h.op_type != "Mul" or not any(const(i, 0.5) for i in h.input): continue
    m = only(h.output[0])
    if not m or m.op_type != "Mul" or x not in m.input: continue
    drop.update(id(k) for k in (d, n, a, h)); gelus.append((id(m), x, m.output[0])); fused += 1
gmap = {i: (x, o) for i, x, o in gelus}; new = []
for n in g.node:
    if id(n) in drop: continue
    if id(n) in gmap:
        x, o = gmap[id(n)]; new.append(helper.make_node("Gelu", [x], [o], domain="com.microsoft", name="gelu_" + o))
    else: new.append(n)
del g.node[:]; g.node.extend(new)
# 3. Transpose(NHWC->NCHW) -> Gelu -> Transpose(NCHW->NHWC)  ==>  Gelu
cons = consumers(); prod = {o: m for m in g.node for o in m.output}; drop = set(); cancelled = 0
perm = lambda n: list(next(a.ints for a in n.attribute if a.name == "perm"))
for n in g.node:
    if n.op_type != "Gelu": continue
    t1 = prod.get(n.input[0]); t2 = only(n.output[0])
    if not (t1 and t2 and t1.op_type == "Transpose" and t2.op_type == "Transpose"): continue
    if perm(t1) != [0, 3, 1, 2] or perm(t2) != [0, 2, 3, 1] or only(t1.output[0]) is not n: continue
    n.input[0] = t1.input[0]; n.output[0] = t2.output[0]; drop.update((id(t1), id(t2))); cancelled += 1
new = [n for n in g.node if id(n) not in drop]; del g.node[:]; g.node.extend(new)
used = {i for n in g.node for i in n.input} | outs
keep = [t for t in g.initializer if t.name in used]; del g.initializer[:]; g.initializer.extend(keep)
del g.value_info[:]
if not any(o.domain == "com.microsoft" for o in model.opset_import): model.opset_import.append(helper.make_opsetid("com.microsoft", 1))
onnx.save(model, dst)
print(f"{os.path.basename(src)}: nodes {n0} -> {len(g.node)} | folded {folded} DequantizeLinear, fused {fused} GELU, removed {cancelled} Transpose pairs | graph file {os.path.getsize(src)/2**20:.1f} -> {os.path.getsize(dst)/2**20:.1f} MB")
