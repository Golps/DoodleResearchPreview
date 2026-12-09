// Five characters, each assigned its own Apple MobileCLIP2 encoder.
export type RacerKey = 'pip'|'nib'|'orbit'|'moss'|'dot'|'pebble'|'zig';
export type Shape = 'robot'|'cat'|'ufo'|'sprout'|'ghost'|'bean'|'bolt';
export type Racer = {key:RacerKey;label:string;color:string;shape:Shape;room:string;short:string;lab:string;modelKey:string};
export const RACERS:Racer[]=[
 {key:'pip',modelKey:'s0',label:'S0',short:'S0',lab:'MobileCLIP2',color:'#FC685D',shape:'robot',room:'#FFD5B4'},
 {key:'nib',modelKey:'s2',label:'S2',short:'S2',lab:'MobileCLIP2',color:'#9481EF',shape:'cat',room:'#D8CBFF'},
 {key:'orbit',modelKey:'b',label:'B',short:'B',lab:'MobileCLIP2',color:'#59A9F2',shape:'ufo',room:'#C2E4FF'},
 {key:'moss',modelKey:'s3',label:'S3',short:'S3',lab:'MobileCLIP2',color:'#55BC91',shape:'sprout',room:'#C2E8B5'},
 {key:'dot',modelKey:'s4',label:'S4',short:'S4',lab:'MobileCLIP2',color:'#FF93B6',shape:'ghost',room:'#FFD1E3'}
];
export const RACER_BY_KEY=Object.fromEntries(RACERS.map(r=>[r.key,r])) as Record<RacerKey,Racer>;
export const RULES={roundSeconds:60};

export function onColor(_color:string){return "#16130f";}
