export type Type='box'|'cylinder'|'sphere'|'cone'|'torus';
export type Feature={id:string;name:string;type:Type;params:Record<string,number>;position:[number,number,number];color:string};
export type Pt=[number,number];
export type Entity=
  |{kind:'line'|'rectangle';a:Pt;b:Pt}
  |{kind:'circle';c:Pt;r:number}
  |{kind:'arc';c:Pt;r:number;start:number;end:number};
export type Sketch={id:string;name:string;plane:'XY'|'XZ'|'YZ';entities:Entity[]};
export type Doc={version:1;features:Feature[];sketches:Sketch[]};

// outline of an entity as a list of points
export function points(e:Entity):Pt[]{
  if(e.kind==='line') return [e.a,e.b];
  if(e.kind==='rectangle') return [e.a,[e.b[0],e.a[1]],e.b,[e.a[0],e.b[1]],e.a];
  const from=e.kind==='arc'?e.start:0;
  let sweep=e.kind==='arc'?e.end-e.start:Math.PI*2;
  if(sweep<=0) sweep+=Math.PI*2;
  return Array.from({length:65},(_,i)=>{
    const t=from+sweep*i/64;
    return [e.c[0]+e.r*Math.cos(t),e.c[1]+e.r*Math.sin(t)] as Pt;
  });
}
export type MeshData={pos:Float32Array;idx:Uint32Array};

export const defaults:Record<Type,Record<string,number>>={
  box:{width:40,depth:30,height:15,holeRadius:0},
  cylinder:{radius:10,height:20},
  sphere:{radius:10},
  cone:{bottomRadius:10,topRadius:0,height:20},
  torus:{ringRadius:12,tubeRadius:3},
};

export function newFeature(type:Type,n:number):Feature{
  return {id:crypto.randomUUID(),name:type[0].toUpperCase()+type.slice(1)+' '+n,type,
    params:{...defaults[type]},position:[(n-1)*35,0,0],color:'#aab0cc'};
}

export function check(f:Feature):string|null{
  const p=f.params;
  for(const [k,v] of Object.entries(p)){
    const zeroOk=k==='holeRadius'||k==='topRadius';
    if(!Number.isFinite(v)||v<0||(!zeroOk&&v===0)) return k+' must be '+(zeroOk?'0 or more':'more than 0');
  }
  if(f.type==='box'&&p.holeRadius*2>=Math.min(p.width,p.depth)) return 'Hole is too big for the box';
  if(f.type==='cone'&&p.bottomRadius===p.topRadius) return 'Cone radii must differ';
  if(f.type==='torus'&&p.tubeRadius>=p.ringRadius) return 'Tube radius must be smaller than ring radius';
  return null;
}
