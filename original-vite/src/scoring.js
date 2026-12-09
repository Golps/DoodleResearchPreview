// Shared by browser inference and offline browser benchmarks.
export function scoreEmbedding(vector,vocabulary,bank=null,indices=null,limit=Infinity){
 if(vector.length!==vocabulary.dimension)throw Error('Image/text dimensions differ');
 let norm=0;for(const x of vector){if(!Number.isFinite(x))throw Error('Model returned invalid image features');norm+=x*x;}norm=Math.sqrt(norm)||1;
 const unit=Float32Array.from(vector,x=>x/norm),values=bank==null?vocabulary.vectors:vocabulary.banks[bank],scales=vocabulary.scales?.[bank==null?0:bank+1];
 if(!values||values.length!==vocabulary.items.length*unit.length)throw Error('Text bank shape differs');
 const candidates=indices||vocabulary.items.map((_,i)=>i);
 return candidates.map(i=>{let score=0;const offset=i*unit.length;if(vocabulary.quantizationBlockSize&&scales){const block=vocabulary.quantizationBlockSize,groups=unit.length/block;for(let g=0;g<groups;g++){let partial=0;for(let j=0;j<block;j++)partial+=unit[g*block+j]*values[offset+g*block+j];score+=partial*scales[i*groups+g];}}else{for(let j=0;j<unit.length;j++)score+=unit[j]*values[offset+j];score*=scales?.[i]??1;}return{label:vocabulary.items[i].label,score};}).sort((a,b)=>b.score-a.score).slice(0,limit);
}

// A local retrieval index of labelled sketches encoded by the same Apple model.
// Views vary reference examples, not the selected answer.
export function scoreSketchReferences(vector,reference,allowed=null,view=0,limit=10){
 if(vector.length!==reference.dimension)throw Error('Sketch/image dimensions differ');
 let norm=0;for(const x of vector){if(!Number.isFinite(x))throw Error('Invalid image features');norm+=x*x;}norm=Math.sqrt(norm)||1;
 const unit=Float32Array.from(vector,x=>x/norm),allowedSet=allowed?new Set(allowed):null;
 if(reference.classifier&&view===0){const head=reference.classifier;return reference.classes.flatMap((label,i)=>{if(allowedSet&&!allowedSet.has(label))return[];let score=head.prior;for(let j=0;j<unit.length;j++)score+=(unit[j]-head.mean[j])*head.weights[i*unit.length+j];return[{label,score}];}).sort((a,b)=>b.score-a.score).slice(0,limit);}
 const groups=reference.groups||reference.classes.map((_,c)=>reference.classIndices.flatMap((x,i)=>x===c?[i]:[]));
 return reference.classes.flatMap((label,c)=>{
  if(allowedSet&&!allowedSet.has(label))return[];
  const all=groups[c],selected=view>=1&&view<=3?all.filter((_,i)=>i%3===view-1):all,examples=selected.length?selected:all,scores=[];
  for(const index of examples){let score=0;const offset=index*unit.length;for(let j=0;j<unit.length;j++)score+=unit[j]*reference.vectors[offset+j];scores.push(score);}
  scores.sort((a,b)=>b-a);const n=Math.min(view===4?1:view===5?3:2,scores.length);if(!n)return[];
  return[{label,score:scores.slice(0,n).reduce((a,b)=>a+b,0)/n}];
 }).sort((a,b)=>b.score-a.score).slice(0,limit);
}
