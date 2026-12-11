// Run with node --test .github/tests/release.mjs (Node 22+).
// Exercise the shipped code. The editable Vite archive predates this release.
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const app = read('assets/app-tFdHIbZ4.js');
const worker = read('assets/arena.worker-q8test.js');
const html = read('index.html');
const manifest = path => JSON.parse(read(path).split('\n')[1]);
const readout = JSON.parse(read('data/apple-s0-readout.json'));

function section(text, start, end) {
  const i = text.indexOf(start);
  const j = text.indexOf(end, i + start.length);
  assert.ok(i >= 0 && j > i, 'Missing release code near ' + start);
  return text.slice(i, j);
}

function makeWorker({gpu = false, online = true} = {}) {
  const context = {
    self: {navigator: {gpu}, postMessage() {}, location: {href:'https://localhost/'}},
    ge: {wasm:{}}, Ke: new Map(), EXT: {s0:{file:'weights'}}, URL, performance,
    structuredClone, memReport() {}, prefetch() {}, requests:0, online,
    fetch: async () => {
      context.requests++;
      return {ok:context.online, arrayBuffer:async () => new ArrayBuffer(4)};
    },
    vc: async () => ({data:new Uint8Array(1)}),
    Xr: {create:async (_, opts) => {
      context.provider = opts.executionProviders[0];
      return {};
    }},
    Da: async () => new Float32Array(512).fill(1)
  };
  const pm = runInNewContext(
    section(worker, 'let wasmReady;', '(function(){"use strict";') +
    section(worker, 'function lm(', 'const Ke=new Map') +
    section(worker, 'async function pm(', 'self.onmessage=') + 'pm', context);
  const ask = (type, body = {}) => pm(1, type, {key:'s0', ...body});
  const load = () => ask('load', {
    cpu:true, loaded:{data:new Uint8Array(1)},
    model:{size:256,sha256:manifest('models/apple-s0/vision-q8nbits.onnx').sha256}
  });
  return {context, ask, load};
}

test('S0 readout matches release, rejects other graphs and respects the switch', async () => {
  const graph = manifest('models/apple-s0/vision-q8nbits.onnx');
  const binary = manifest('data/apple-s0-readout.f32');
  assert.equal(graph.sha256, readout.modelSha256);
  assert.equal(binary.sha256, readout.sha256);
  assert.equal(binary.bytes, readout.bytes);
  assert.ok(app.includes(graph.sha256));
  const model = {sha256:graph.sha256, dimension:512};
  const prepare = runInNewContext(
    section(app, 'async function UE()', 'function BE(') + 'UE', {
      ic:url => url, Qa:{s0:model},
      fetch:async () => ({ok:true,json:async () => structuredClone(readout)}),
      Ih:async () => ({data:new Uint8Array(binary.bytes)})
    });
  const reference = await prepare();
  model.sha256 = 'wrong';
  await assert.rejects(prepare(), /does not match/);
  const {ask, load} = makeWorker();
  await load();
  await ask('reference', {reference});
  for (const scope of ['rounds','all']) {
    await ask('vocabulary', {scope,dimension:512,items:[{label:'cat'}],vectors:new Float32Array(512)});
    for (const useReferences of [true,false]) {
      const result = await ask('infer', {pixels:[], scope, useReferences});
      assert.equal(result.method, scope === 'rounds' && useReferences ? 'Sketch readout' : 'Word matches');
      assert.equal(result.ranked[0][0].label, 'cat');
    }
  }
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
  let state, fail = true;
  const context = {
    location:{search:single ? '?single=1' : ''}, URLSearchParams, performance,
    __doodlePhone:!single, __doodleNoS4:!single, __doodleAll:true,
    __doodleCpuKeys:new Set(single ? [] : ['s0','s2','b','s3']), __doodlePaused:new Set(),
    setTimeout:fn => setImmediate(fn),
    Y:{
      useRef:current => ({current}), useEffect:fn => fn(),
      useState:value => [typeof value === 'function' ? value() : value, next => {
        if(next?.s0)state = next;
      }]
    },
    Qa:{s0:{},s2:{},b:{},s3:{},s4:{}},
    LE:() => ({ask:async (type, payload) => {
      if(type === 'load')loads.push(payload.key);
      return {backend:single ? 'webgpu' : 'wasm'};
    }}),
    UE:async () => {throw Error('readout unavailable')},
    ov:async (_, cb, {scope}) => {
      if(fail && scope === 'all')throw Error('word bank unavailable');
      return {vectors:new Int8Array(1)};
    }
  };
  const arena = runInNewContext(section(app, 'const hn=["s0"', 'var mh={exports:') + 'HE()', context);
  await arena.ensureAll();
  for(let i=0; i<50 && !state?.[single ? 's0' : 's3']?.wordError; i++)
    await new Promise(resolve => setImmediate(resolve));
  fail = false;
  return {arena, loads, state};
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

test('desktop single mode allows switching to S4', async () => {
  const {arena,loads} = await arenaFixture(true);
  assert.deepEqual(loads, ['s0']);
  await arena.retry('s4');
  assert.deepEqual(loads, ['s0','s4']);
});

function raceFixture(loaded = true) {
  let time = 0, nextId = 0, tick, state, top = 'cat';
  const timers = new Map();
  function advance(ms) {
    const end = time + ms;
    for (;;) {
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
    setTimeout(fn,ms) {timers.set(++nextId,{fn,at:time+Math.max(ms,0)});return nextId},
    clearTimeout:id => timers.delete(id), performance:{now:() => time},
    Y:{
      useState:fn => [state = fn(),next => {state = next}],
      useRef:current => ({current}), useEffect:fn => fn()
    },
    lc:['car'], ga:[{key:'bot',modelKey:'s0'}], Li:word => word,
    ca:{tick(){},win(){},sparkle(){},unlock(){},close(){}}
  };
  const race = runInNewContext(section(app, 'const nm={quick:', 'function oce(') +
    section(app, 'const Ol=', 'const Y0={type:') + 'dce', context);
  const pad = {current:{
    ink:() => 300, strokes:() => [{points:[[0,0],[120,0],[120,130]],done:true}],
    snapshotPixels:() => ({width:256}), clear(){}
  }};
  const arena = {canInfer:() => loaded,inspectKey:'s0',infer:async (_,opts) => {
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

test('a match arriving after the deadline cannot win between polls', async () => {
  const r = raceFixture();
  r.top = 'car'; r.game.start(); r.game.onChange(); r.advance(59950);
  const infer = r.arena.infer;
  r.arena.infer = (...args) => {r.advance(100);return infer(...args)};
  await r.game.look();
  assert.equal(r.state.winner,null);
  assert.equal(r.state.endedAt,60000);
});
