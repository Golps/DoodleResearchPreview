import type {Shape} from './racers';
export type Prim={d:string}|{c:[number,number,number]}|{r:[number,number,number,number,number]};
export type Body={eyeY:number;gap:number;prims:Prim[];round?:number};
// Project character artwork. Motion is implemented by the character renderer.
export const BODIES:Record<Shape,Body>={
 robot:{eyeY:34,gap:10,prims:[{r:[7,16,50,42,12]},{r:[0,28,8,18,3]},{r:[56,28,8,18,3]},{r:[30,7,4,12,2]},{c:[32,7,5]}]},
 cat:{eyeY:35,gap:10,prims:[{d:'M8 29 L8 5 L25 17 Q32 12 39 17 L56 5 L56 30 Q63 59 32 60 Q2 59 8 29 Z'}],round:3},
 ufo:{eyeY:32,gap:10,prims:[{d:'M13 33 Q13 5 32 5 Q51 5 51 33 Z'},{r:[2,31,60,18,9]},{c:[15,50,5]},{c:[49,50,5]}]},
 sprout:{eyeY:40,gap:10,prims:[{r:[8,22,48,38,17]},{d:'M32 24 Q10 20 15 4 Q34 3 32 24 M32 24 Q31 4 51 7 Q54 24 32 24'}]},
 ghost:{eyeY:29,gap:10,prims:[{d:'M8 57 V29 Q8 5 32 5 Q56 5 56 29 V57 L48 49 L40 58 L32 50 L24 58 L16 49 Z'}]},
 bean:{eyeY:32,gap:9,prims:[{d:'M12 10 Q37 -1 50 14 Q64 34 48 54 Q21 69 9 51 Q-1 35 12 10 Z'}]},
 bolt:{eyeY:35,gap:8,prims:[{d:'M31 3 L52 6 L40 25 L59 25 L26 62 L29 41 L8 41 Z'}],round:5}
};
export const CROWN_PATH='M3 19 L1.5 5 L9.5 11 L16 2 L22.5 11 L30.5 5 L29 19 Z';
