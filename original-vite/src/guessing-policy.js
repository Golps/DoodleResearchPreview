import {canonicalWord} from './word-matching.js';
// Starting heuristics for gameplay, not calibrated model confidence.
export const PROFILES = {
 quick: {label:'Quick', firstLookMs:600, gapMs:450, minInk:160, minScore:.24, minMargin:.015, stableReads:2, stabilityMs:400},
 balanced: {label:'Balanced', firstLookMs:700, gapMs:500, minInk:160, minScore:.25, minMargin:.02, stableReads:2, stabilityMs:400},
 cautious: {label:'Cautious', firstLookMs:1500, gapMs:950, minInk:220, minScore:.28, minMargin:.035, stableReads:3, stabilityMs:1200}
};

export function drawingEvidence(strokes) {
 let ink=0, meaningfulStrokes=0, bent=false, drawing=false;
 for (const stroke of strokes) {
  const points=stroke.points;if(!points.length)continue;
  drawing ||= !stroke.done;
  let length=0;
  for(let i=1;i<points.length;i++)length+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
  ink+=length;if(length>=18)meaningfulStrokes++;
  const [a,b]=[points[0],points.at(-1)], dx=b[0]-a[0],dy=b[1]-a[1],chord=Math.hypot(dx,dy);
  let deviation=0;for(const p of points)deviation=Math.max(deviation,chord<1?Math.hypot(p[0]-a[0],p[1]-a[1]):Math.abs(dy*(p[0]-a[0])-dx*(p[1]-a[1]))/chord);
  if(deviation>=30&&length>=100)bent=true;
 }
 return {ink, meaningfulStrokes, structured:meaningfulStrokes>=2||bent, drawing};
}

export function observationGate(evidence, ageMs, profile) {
 if(evidence.ink<profile.minInk||!evidence.structured)return {ready:false,waitMs:0,reason:'Add a little more shape…'};
 const waitMs=Math.max(0,profile.firstLookMs-ageMs);
 return {ready:waitMs===0,waitMs,reason:waitMs?'Let me watch for a moment…':''};
}

export function updateCandidate(previous, ranked, now, profile) {
 const [first,second]=ranked;
 if(!first||first.score<profile.minScore||first.score-(second?.score??0)<profile.minMargin)return null;
 if(previous?.label===first.label) {
  // Renders and rapid repeated clicks do not count as extra evidence.
  if(now-previous.lastAt<profile.stabilityMs/(profile.stableReads-1))return previous;
  return {...previous,reads:previous.reads+1,lastAt:now};
 }
 return {label:first.label,reads:1,firstAt:now,lastAt:now};
}

// Confidence can fast-track a strong result before its presentation beat.
// It must never veto an exact answer a pal has actually said.
export function acceptsConfidentWin(candidate,target,evidence,ageMs,profile) {
 return Boolean(target&&canonicalWord(candidate?.label||'')===canonicalWord(target)&&candidate.reads>=profile.stableReads&&
  candidate.lastAt-candidate.firstAt>=profile.stabilityMs&&
  observationGate(evidence,ageMs,profile).ready);
}

export function judgeGuess(label,target) {
 const normalize=text=>text.toLowerCase().trim().replace(/\s+/g,' ');
 if(!target)return 'pending';
 if(canonicalWord(label)===canonicalWord(target))return 'correct';
 const words=text=>normalize(text).replace(/[^a-z ]/g,'').split(/ +/).filter(w=>!['a','an','the','with','of'].includes(w));
 const a=words(label),b=words(target);
 const close=a.length>0&&b.length>0&&((a.length<b.length&&a.every(w=>b.includes(w)))||(b.length<a.length&&b.every(w=>a.includes(w))));
 return close?'close':'wrong';
}

// Preserve raw model rankings for inspection; do not narrate generic ink as an object.
export function isGenericInkGuess(label){return ['line','oblong','simple closed curve'].includes(canonicalWord(label));}
