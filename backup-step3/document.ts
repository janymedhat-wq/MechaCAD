export type Type='box'|'cylinder'|'sphere'|'cone'|'torus';
export type Feature={id:string;name:string;type:Type;params:Record<string,number>;position:[number,number,number];color:string};
export type Doc={version:1;features:Feature[]};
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
