// Run with node --test .github/tests/release.mjs (Node 22+).
// Exercise the shipped code. The editable Vite archive predates this release.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const app = read('assets/app-tFdHIbZ4.js');
const worker = read('assets/arena.worker-q8test.js');
const html = read('index.html');
const manifest = path => JSON.parse(read(path).split('\n')[1]);

function section(text, start, end) {
  const i = text.indexOf(start);
  const j = text.indexOf(end, i + start.length);
  assert.ok(i >= 0 && j > i, 'Missing release code near ' + start);
  return text.slice(i, j);
}

function makeWorker({gpu = false, online = true} = {}) {
  const context = {
    self: {navigator: {gpu}, postMessage() {}, location: {href:'https://localhost/'}},
    ge: {wasm:{numThreads:1}}, Ke: new Map(), EXT: {s0:{file:'weights'}}, URL, performance,
    structuredClone, memReport() {}, prefetch() {}, requests:0, online,
    fetch: async () => {
      context.requests++;
      return {ok:context.online, arrayBuffer:async () => new ArrayBuffer(4)};
    },
    vc: async () => ({data:new Uint8Array(1)}),
    Xr: {create:async (_, opts) => {
      context.provider = opts.executionProviders[0];
      context.input = context.ge.wasm.wasmBinary;
      return {release:async () => {}};
    }},
    Da: async () => new Float32Array(512).fill(1)
  };
  const pm = runInNewContext(
    section(worker, 'let wasmReady;', '(function(){"use strict";') +
    section(worker, 'function lm(', 'const Ke=new Map') +
    section(worker, 'async function pm(', 'self.onmessage=') + 'pm', context);
  const ask = (type, body = {}) => pm(1, type, {key:'s0', ...body});
  const load = (cpu = true) => ask('load', {
    cpu, loaded:{data:new Uint8Array(1)},
    model:{size:256,sha256:manifest('models/apple-s0/vision-q8nbits.onnx').sha256}
  });
  return {context, ask, load};
}

const prepareAssist = (key, model, meta, data) => runInNewContext(
  section(app, 'async function UE(n)', 'function BE(') + 'UE', {
    ic:url => url, Qa:{[key]:model}, Float32Array, Int8Array,
    fetch:async () => ({ok:true,json:async () => structuredClone(meta)}),
    Ih:async () => ({data})
  })(key);

test('every doodle assist matches its shipped graph and rejects any other', async () => {
  for(const key of ['s0','s2','b','s3','s4']) {
    const graph = manifest(`models/apple-${key}/vision-q8nbits.onnx`);
    const meta = JSON.parse(read(`data/apple-${key}-doodle.json`));
    const data = new Uint8Array(readFileSync(new URL('../..' + meta.binary, import.meta.url)));
    assert.equal(meta.modelSha256, graph.sha256);
    assert.equal(createHash('sha256').update(data).digest('hex'), meta.sha256);
    assert.equal(data.length, meta.bytes);
    assert.ok(app.includes(graph.sha256));
    const model = {sha256:graph.sha256, dimension:meta.dimension};
    const assist = await prepareAssist(key, model, meta, data);
    for(const scope of ['rounds','all']) {
      const {scales,bias,weights} = assist.scopes[scope];
      assert.deepEqual([scales.length,bias.length,weights.length],
        [meta.dimension,meta.dimension,meta.dimension**2]);
      assert.ok([...scales,...bias].every(Number.isFinite));
    }
    await assert.rejects(prepareAssist(key, {...model,sha256:'wrong'}, meta, data), /does not match/);
    await assert.rejects(prepareAssist(key, model, {...meta,bytes:meta.bytes-1}, data), /size differs/);
  }
});

test('assist corrects features in both modes and respects the switch', async () => {
  const {ask,load,context} = makeWorker(), n = 512;
  await load();
  // Features point at "cat". The correction turns Rounds towards "dog" through
  // its weights and Free Play towards "cow" through its bias.
  context.Da = async () => Float32Array.from({length:n},(_,i) => i ? 0 : 7);
  const layer = () => ({scales:new Float32Array(n).fill(.01),bias:new Float32Array(n),weights:new Int8Array(n*n)});
  const scopes = {rounds:layer(),all:layer()};
  scopes.rounds.weights[1*n+0] = 127;
  scopes.all.bias[2] = 3;
  const vectors = new Float32Array(3*n);
  ['cat','dog','cow'].forEach((_,i) => {vectors[i*n+i] = 1});
  for(const scope of ['rounds','all'])
    await ask('vocabulary',{scope,dimension:n,items:['cat','dog','cow'].map(label => ({label})),vectors:vectors.slice()});
  const top = async (scope,useReferences) => {
    const {ranked,method} = await ask('infer',{pixels:[],scope,useReferences});
    return [ranked[0][0].label,method];
  };
  assert.deepEqual(await top('rounds',true),['cat','Word matches']);
  const modelSha256 = manifest('models/apple-s0/vision-q8nbits.onnx').sha256;
  await assert.rejects(ask('reference',{reference:{modelSha256:'wrong',scopes}}),/does not match/);
  await ask('reference',{reference:{modelSha256,scopes}});
  assert.deepEqual(await top('rounds',true),['dog','Doodle assist']);
  assert.deepEqual(await top('all',true),['cow','Doodle assist']);
  for(const scope of ['rounds','all'])assert.deepEqual(await top(scope,false),['cat','Word matches']);
  const {ranked:[[first]]} = await ask('infer',{pixels:[],scope:'rounds',useReferences:true});
  assert.ok(Math.abs(first.score - 1.27/Math.hypot(1,1.27)) < 1e-6, 'Scores stay cosines');
});

test('a failed runtime download can be retried in place', async () => {
  const {load, context} = makeWorker({online:false});
  await assert.rejects(load(), /Runtime is unavailable/);
  const before = context.requests;
  context.online = true;
  assert.equal((await load()).backend, 'wasm');
  assert.equal(context.requests, before + 2);
});

test('CPU mode reports the provider it uses with or without WebGPU', async () => {
  for (const gpu of [true,false]) {
    const {context,load} = makeWorker({gpu});
    assert.equal((await load()).backend, 'wasm');
    assert.equal(context.provider, 'wasm');
  }
});

test('only a successful single-thread CPU warmup releases the runtime input', async () => {
  const {context, load, ask} = makeWorker();
  const warmup = context.Da;
  context.Da = async () => { throw Error('warmup failed') };
  await assert.rejects(load(), /warmup failed/);
  const bytes = context.input;
  assert.equal(bytes.byteLength, 8);
  assert.equal(context.ge.wasm.wasmBinary, bytes);
  context.Da = warmup;
  await load();
  assert.equal(bytes.byteLength, 0);
  assert.equal(context.ge.wasm.wasmBinary, undefined);
  await ask('unload');
  await load();
  assert.equal(context.requests, 2);

  const gpu = makeWorker({gpu:true});
  assert.equal((await gpu.load(false)).backend, 'webgpu');
  assert.equal(gpu.context.input.byteLength, 8);
  const threaded = makeWorker();
  threaded.context.ge.wasm.numThreads = 2;
  await threaded.load();
  assert.equal(threaded.context.input.byteLength, 8);
});

test('cleanup handles older browsers and transfer failures', async () => {
  for (const unsupported of [false,true]) {
    const {context,load} = makeWorker();
    const create = context.Xr.create;
    context.Xr.create = async (...args) => {
      const session = await create(...args);
      context.input.transfer = undefined;
      if (unsupported)context.structuredClone = () => {throw Error('unsupported')};
      return session;
    };
    assert.equal((await load()).backend, 'wasm');
    assert.equal(context.input.byteLength, unsupported ? 8 : 0);
  }
});

test('dropping Free Play preserves Rounds and supports a new word bank', async () => {
  const {ask,load} = makeWorker();
  await load();
  const add = (scope,label) => ask('vocabulary', {
    scope,dimension:512,items:[{label}],vectors:new Float32Array(512)
  });
  const guess = async scope => (await ask('infer',{pixels:[],scope})).ranked[0][0].label;
  await add('rounds','cat');
  await add('all','dog');
  assert.equal(await guess('all'),'dog');
  await ask('dropAllWords');
  await ask('dropAllWords');
  assert.equal(await guess('rounds'),'cat');
  await assert.rejects(guess('all'), /not prepared/);
  await add('all','bird');
  assert.equal(await guess('all'),'bird');
});

test('retire only the old Doodle service worker', async () => {
  const origin = 'https://localhost', base = origin + '/DoodleResearchPreview/';
  const removed = [];
  const registration = (scope, file) => ({
    scope, active: {scriptURL:scope + file}, unregister:async () => removed.push(file)
  });
  const serviceWorker = {getRegistrations: async () => [
    registration(origin + '/other/', 'coi-sw.js'),
    registration(base, 'other.js'), registration(base, 'coi-sw.js?v=1')
  ]};
  runInNewContext(section(html, '(()=>{const q=new URLSearchParams', '</script>'), {
    navigator:{serviceWorker,userAgent:'iPhone'},location:{origin,search:''},
    URL,URLSearchParams,addEventListener() {}
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(removed, ['coi-sw.js?v=1']);
});

async function arenaFixture(single = false) {
  const loads = [];
  let state, release, fail = true;
  const calls = [];
  const context = {
    location:{search:single ? '?single=1' : ''}, URLSearchParams, performance,
    __doodlePhone:!single, __doodleNoS4:!single, __doodleAll:true,
    __doodleCpuKeys:new Set(single ? [] : ['s0','s2','b','s3']), __doodlePaused:new Set(),
    setTimeout(fn,ms) {
      if(ms !== 15000)return setImmediate(fn);
      return release = fn;
    },
    clearTimeout(fn) {if(fn === release)release = null},
    BE:() => 'snapshot', window:{dispatchEvent(){}}, Event,
    Y:{
      useRef:current => ({current}), useEffect:fn => fn(),
      useState:value => [typeof value === 'function' ? value() : value, next => {
        if(next?.s0)state = next;
      }]
    },
    Qa:{s0:{},s2:{},b:{},s3:{},s4:{}},
    LE:() => ({stop:async () => {},ask:async (type, payload) => {
      calls.push([type,payload.key,payload.scope]);
      if(context.handle)await context.handle(type,payload);
      if(type === 'infer')return {
        ranked:[context.ranking?.(payload.key) || [{label:'cat',score:.21}]],method:'Word matches'
      };
      if(type === 'load')loads.push(payload.key);
      return {backend:single ? 'webgpu' : 'wasm'};
    }}),
    UE:async () => {throw Error('readout unavailable')},
    ov:async (_, cb, {scope}) => {
      if(fail && scope === 'all')throw Error('word bank unavailable');
      if(scope === 'all' && context.words)await context.words(_);
      return {vectors:new Int8Array(1)};
    }
  };
  const arena = runInNewContext(section(app, 'const hn=["s0"', 'var mh={exports:') + 'HE()', context);
  await arena.ensureAll();
  for(let i=0; i<50 && !state?.[single ? 's0' : 's3']?.wordError; i++)
    await new Promise(resolve => setImmediate(resolve));
  fail = false;
  return {arena, loads, calls, context, get state(){return state}, expire(){
    const fn = release;
    release = null;
    fn?.();
  }};
}

test('phones load four models without GPU and a failed bank leaves Rounds playable', async () => {
  const {arena,loads,state} = await arenaFixture();
  assert.deepEqual(loads, ['s0','s2','b','s3']);
  assert.ok(state.s4.blocked);
  assert.equal(state.s0.wordError, 'word bank unavailable');
  assert.equal(state.s0.readoutError, 'readout unavailable');
  assert.equal(arena.canInfer('s0','rounds'), true);
  assert.equal(arena.canInfer('s0','all'), false);
  await arena.ensureAll();
  assert.equal(arena.canInfer('s0','all'), true);
});

const flush = () => new Promise(resolve => setImmediate(resolve));

test('release broadcasts only to workers that already exist', async () => {
  const events = [];
  const make = runInNewContext(section(app,'function LE(','function VE(')
    .replace('import.meta.url','"https://localhost/"') + 'LE',{
      URL,URLSearchParams,location:{search:''},Worker:class {},
      __doodleCpuKeys:new Set(['s0','s2','s3']),__doodleCpuLanes:{s3:1},
      VE:worker => ({ask:async op => events.push([worker.__cpu,op])})
    });
  const group = make();
  await group.ask('dropAllWords',{});
  assert.equal(events.length,0);
  for(const key of ['s0','s2','s3'])await group.ask('load',{key});
  await group.ask('dropAllWords',{});
  assert.deepEqual(events.filter(([,op])=>op==='dropAllWords'),[[1,'dropAllWords'],[2,'dropAllWords']]);
});

test('a quick return keeps Free Play warm, then leaving frees only broad banks', async () => {
  assert.ok(app.includes('function I(){o.leaveFreePlay(),U("round")'));
  const f = await arenaFixture(), {arena,calls} = f;
  await arena.ensureAll();
  const bank = arena.vocabRef.current.s0.all;
  arena.leaveFreePlay();
  await arena.ensureAll();
  f.expire();
  assert.equal(arena.vocabRef.current.s0.all,bank);
  assert.equal(calls.filter(([op]) => op === 'dropAllWords').length,0);
  arena.leaveFreePlay();
  arena.retryWords();
  f.expire();
  assert.equal(calls.filter(([op]) => op === 'dropAllWords').length,1);
  for(const key of f.loads) {
    assert.equal(arena.canInfer(key,'rounds'),true);
    assert.equal(arena.canInfer(key,'all'),false);
    assert.equal(f.state[key].wordsReady,false);
  }
  await arena.ensureAll();
  assert.notEqual(arena.vocabRef.current.s0.all,bank);
  assert.ok(arena.canInfer('s0','all'));
});

test('a stale download or worker reply cannot overwrite a reloaded bank', async () => {
  for(const phase of ['download','reply','error']) {
    const f = await arenaFixture(), {arena,context} = f;
    const gate = Promise.withResolvers();
    if(phase === 'reply')context.handle = (type,payload) =>
      type === 'vocabulary' && payload.scope === 'all' ? gate.promise : undefined;
    else context.words = () => gate.promise;
    const first = arena.ensureAll();
    await flush();
    arena.leaveFreePlay();
    f.expire();
    assert.equal(f.state.s0.wordsLoading,false);
    context.words = context.handle = null;
    await arena.ensureAll();
    const current = arena.vocabRef.current.s0.all;
    const posts = f.calls.length;
    if(phase === 'error')gate.reject(Error('stale failure'));
    else gate.resolve();
    await first;
    assert.equal(f.calls.length,posts);
    assert.equal(arena.vocabRef.current.s0.all,current);
    assert.equal(f.state.s0.wordError,'');
    assert.ok(f.state.s0.wordsReady);
  }
});

test('a single-model switch invalidates an old word request on the same worker', async () => {
  const {context,arena} = await arenaFixture(true);
  const gate = Promise.withResolvers();
  context.words = () => gate.promise;
  const pending = arena.ensureAll();
  context.words = null;
  await arena.retry('s4');
  gate.resolve();
  await pending;
  await arena.ensureAll();
  assert.equal(arena.vocabRef.current.s0,undefined);
  assert.ok(arena.canInfer('s4','all'));
});

test('desktop single mode allows switching to S4', async () => {
  const {arena,loads} = await arenaFixture(true);
  assert.deepEqual(loads, ['s0']);
  await arena.retry('s4');
  assert.deepEqual(loads, ['s0','s4']);
});

function raceFixture(loaded = true, actualArena, keys = ['s0']) {
  let time = 0, nextId = 0, tick, state, top = 'cat';
  const timers = new Map();
  function advance(ms) {
    const end = time + ms;
    let iterations = 0;
    for (;;) {
      assert.ok(++iterations < 10000, 'Clock did not advance');
      const next = [...timers].sort((a,b) => a[1].at - b[1].at)[0];
      if(!next || next[1].at > end)break;
      timers.delete(next[0]);
      time = next[1].at;
      next[1].fn();
    }
    time = end;
  }
  const context = {
    setInterval(fn) {tick = fn},
    // A positive fractional delay must advance the virtual clock. Rounding
    // back to the same instant can loop forever at the 80 ms speech gap.
    setTimeout(fn,ms) {
      timers.set(++nextId,{fn,at:time+Math.max(Math.ceil(ms),0)});
      return nextId;
    },
    clearTimeout:id => timers.delete(id), performance:{now:() => time},
    Y:{
      useState:fn => [state = fn(),next => {state = next}],
      useRef:current => ({current}), useEffect:fn => fn()
    },
    lc:['car'], ga:keys.map((modelKey,i)=>({key:i ? modelKey : 'bot',modelKey})), Li:word => word,
    ca:{tick(){},win(){},sparkle(){},unlock(){},close(){}}
  };
  const race = runInNewContext(section(app, 'const nm={quick:', 'function oce(') +
    section(app, 'const Ol=', 'const Y0={type:') + 'dce', context);
  const pad = {current:{
    ink:() => 300, strokes:() => [{points:[[0,0],[120,0],[120,130]],done:true}],
    snapshotPixels:() => ({width:256,data:[]}), clear(){}, undo(){}
  }};
  const arena = actualArena || {canInfer:() => loaded,inspectKey:'s0',infer:async (_,opts) => {
    opts.onResult('s0',{ranked:[[{label:top,score:.21},{label:'dog',score:.20}]]},25);
  }};
  const game = race({pad,arena,loaded,model:{size:256},vocabulary:{current:{}}});
  return {game,arena,advance,tick,get state(){return state},set top(value){top=value}};
}

test('Free Play waits for usable words and Clear preserves the clock', () => {
  assert.ok(app.includes('loaded:freeReady&&m'));
  assert.ok(app.includes('locked:ae||!freeReady'));
  const waiting = raceFixture(false);
  waiting.game.start();
  assert.equal(waiting.state.startedAt,null);
  const r = raceFixture();
  r.game.start(); r.game.onChange(); r.advance(500);
  r.game.clearDrawing();
  assert.equal(r.state.startedAt,0);
  r.advance(59500); r.tick();
  assert.equal(r.state.endedAt,60000);
});

test('idle guesses use close alternatives and previously spoken words stay suppressed', async () => {
  const r = raceFixture();
  r.game.start(); r.game.onChange(); r.advance(1100);
  await r.game.look(); r.advance(3000);
  r.tick(); await new Promise(resolve => setImmediate(resolve)); r.advance(3000);
  for(const top of ['horse','cat']) {
    r.top = top; r.game.onChange(); await r.game.look(); r.advance(3200);
  }
  assert.equal(r.state.lanes[0].guesses.map(g => g.text).join(','), 'cat,dog,horse');
  r.top = 'car'; r.game.onChange(); await r.game.look();
  assert.equal(r.state.winner,'bot');
});

const inferenceCount = f => f.calls.filter(([type]) => type === 'infer').length;

test('four CPU bots can offer two idle alternatives from one genuine read each', async () => {
  const f = await arenaFixture();
  f.context.ranking = () => ['cat','line','simple closed curve','oblong','dog','fish']
    .map((label,i) => ({label,score:.21-i*.004}));
  const r = raceFixture(true,f.arena,f.loads);
  r.game.start(); r.game.onChange(); r.advance(1100);
  await r.game.look(); await flush();
  const first = f.state.s0, observations = r.game.evaluation().observations;
  assert.equal(inferenceCount(f),4);
  assert.equal(first.predictions.length,5);
  for(let i=0;i<2;i++){
    r.advance(4000); r.tick(); await flush();
  }
  r.advance(4000);
  assert.equal(inferenceCount(f),4);
  assert.equal(r.state.read,1);
  assert.equal(observations.length,4);
  assert.equal(f.state.s0,first);
  for(const lane of r.state.lanes)assert.equal(lane.guesses.map(g=>g.text).join(','),'cat,dog,fish');
  await r.game.look(true); await flush();
  assert.equal(inferenceCount(f),8);
  r.game.onChange(); r.advance(1000); r.tick(); await flush();
  assert.equal(inferenceCount(f),12);
  r.game.undo(); await r.game.look(); await flush();
  assert.equal(inferenceCount(f),16);
});

test('a busy bot finishes its original read while the others reuse theirs', async () => {
  const f = await arenaFixture(), gate = Promise.withResolvers();
  f.context.handle = (type,{key}) => type === 'infer' && key === 'b' ? gate.promise : undefined;
  f.context.ranking = key => [
    {label:key==='b'?'car':'cat',score:.21},{label:'dog',score:.2}
  ];
  const r = raceFixture(true,f.arena,f.loads);
  r.game.start(); r.game.onChange(); r.advance(1100);
  await r.game.look(); await flush();
  r.advance(4000); r.tick(); await flush();
  assert.equal(inferenceCount(f),4);
  assert.equal(r.game.evaluation().observations.length,3);
  assert.equal(r.state.winner,null);
  gate.resolve(); await flush();
  assert.equal(r.state.winner,'b');
  assert.equal(r.game.evaluation().observations.length,4);
});

test('a potentially winning runner-up keeps every lane fresh and honors the deadline', async () => {
  for(const late of [false,true]){
    const f = await arenaFixture();
    f.context.ranking = key => [{label:'cat',score:.21},{label:key==='s3'?'car':'dog',score:.2}];
    const r = raceFixture(true,f.arena,f.loads);
    r.game.start(); r.game.onChange(); r.advance(1100);
    await r.game.look(); await flush();
    assert.equal(r.state.winner,null);
    r.advance(late ? 58850 : 4000);
    const gate = Promise.withResolvers();
    f.context.handle = type => type === 'infer' ? gate.promise : undefined;
    r.tick(); await flush();
    assert.equal(inferenceCount(f),8);
    assert.equal(r.state.winner,null);
    if(late)r.advance(100);
    gate.resolve(); await flush();
    assert.equal(r.state.winner,late?null:'s3');
    if(late)assert.equal(r.state.endedAt,60000);
  }
});

test('confirmation reads are genuine even when the drawing is unchanged', async () => {
  const f = await arenaFixture();
  f.context.ranking = () => [{label:'cat',score:.5},{label:'dog',score:.2}];
  const r = raceFixture(true,f.arena,f.loads);
  r.game.start(); r.game.onChange(); r.advance(1100);
  r.tick(); await flush();
  r.advance(500); r.tick(); await flush();
  assert.equal(inferenceCount(f),8);
  assert.equal(r.game.evaluation().observations.length,8);
});

test('cache misses after input, scope, assistance, bank, reset and worker changes', async () => {
  const f = await arenaFixture();
  await f.arena.ensureAll();
  const opts = {epoch:1,revision:1,scope:'rounds',canReuseIdle:()=>true,onResult(){}};
  async function check(expectedNew) {
    const before = inferenceCount(f);
    await f.arena.infer({data:[]},opts); await flush();
    assert.equal(inferenceCount(f)-before,expectedNew);
  }
  await check(4); await check(0);
  opts.revision++; await check(4);
  opts.epoch++; await check(4);
  opts.useReferences = false; await check(4);
  f.state.s0.readoutReady = true; await check(4);
  opts.scope = 'all'; await check(4); await check(0);
  f.arena.leaveFreePlay(); f.expire();
  await f.arena.ensureAll(); await check(4);
  f.arena.clearPredictions(); await check(4); await check(0);
  await f.context.__doodleRestart(true);
  for(let i=0;i<50 && !f.state.s3.wordsReady;i++)await flush();
  assert.ok(f.state.s3.wordsReady);
  await check(4);
});

test('a stale reply after a restart cannot supply an idle guess', async () => {
  const f = await arenaFixture(), gate = Promise.withResolvers();
  f.context.handle = type => type === 'infer' ? gate.promise : undefined;
  let reports = 0;
  const opts = {epoch:1,revision:1,scope:'rounds',canReuseIdle:()=>true,onResult(){reports++}};
  await f.arena.infer({data:[]},opts);
  await f.context.__doodleRestart(true);
  for(let i=0;i<50 && !f.state.s3.ready;i++)await flush();
  f.context.handle = null;
  gate.resolve(); await flush();
  assert.equal(reports,0);
  await f.arena.infer({data:[]},opts); await flush();
  assert.equal(reports,4);
  assert.equal(inferenceCount(f),8);
});

test('a match arriving after the deadline cannot win between polls', async () => {
  const r = raceFixture();
  r.top = 'car'; r.game.start(); r.game.onChange(); r.advance(59950);
  const infer = r.arena.infer;
  r.arena.infer = (...args) => {r.advance(100);return infer(...args)};
  await r.game.look();
  assert.equal(r.state.winner,null);
  assert.equal(r.state.endedAt,60000);
});
