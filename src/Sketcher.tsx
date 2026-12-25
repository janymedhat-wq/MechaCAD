import {useEffect,useState} from 'react';
import {points,Entity,Pt,Sketch} from './document';

const tools=['line','rectangle','circle','arc'] as const;
const hints={line:['Click the start','Click the end'],rectangle:['Click a corner','Click the opposite corner'],
  circle:['Click the center','Click to set radius'],arc:['Click the center','Click the start','Click the end (counterclockwise)']};
const dist=(a:Pt,b:Pt)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const angle=(c:Pt,p:Pt)=>Math.atan2(p[1]-c[1],p[0]-c[0]);
const snapPoints=(e:Entity):Pt[]=>{
  if(e.kind==='circle') return [e.c];
  if(e.kind==='arc'){const p=points(e);return [e.c,p[0],p[p.length-1]];}
  return points(e);
};

function build(tool:typeof tools[number],p:Pt[]):Entity|null{
  if(p.length<2||dist(p[0],p[1])===0) return null;
  const [a,b]=p;
  if(tool==='line') return {kind:'line',a,b};
  if(tool==='rectangle') return a[0]===b[0]||a[1]===b[1]?null:{kind:'rectangle',a,b};
  if(tool==='circle') return {kind:'circle',c:a,r:dist(a,b)};
  return p.length<3?null:{kind:'arc',c:a,r:dist(a,b),start:angle(a,b),end:angle(a,p[2])};
}

export default function Sketcher({sketch,onFinish,onCancel}:{sketch:Sketch;onFinish:(s:Sketch)=>void;onCancel:()=>void}){
  const [s,setS]=useState(sketch);
  const [tool,setTool]=useState<typeof tools[number]>('line');
  const [picked,setPicked]=useState<Pt[]>([]);
  const [hover,setHover]=useState<Pt>([0,0]);

  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape') setPicked([]);};
    addEventListener('keydown',key);
    return ()=>removeEventListener('keydown',key);
  },[]);

  // pointer position in mm, snapped to existing points first, then a 5 mm grid
  const at=(e:React.PointerEvent<SVGSVGElement>):Pt=>{
    const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    const p:Pt=[q.x,-q.y];
    const near=s.entities.flatMap(snapPoints).find(n=>dist(n,p)<3);
    return near??[Math.round(p[0]/5)*5,Math.round(p[1]/5)*5];
  };
  const click=(e:React.PointerEvent<SVGSVGElement>)=>{
    const next=[...picked,at(e)];
    const done=next.length===(tool==='arc'?3:2);
    if(!done) return setPicked(next);
    const made=build(tool,next);
    if(made) setS({...s,entities:[...s.entities,made]});
    setPicked([]);
  };

  const preview=picked.length?build(tool,[...picked,hover])??build('line',[picked[0],hover]):null;
  const draw=(e:Entity,key:number|string,color:string)=>(
    <polyline key={key} points={points(e).map(([x,y])=>x+','+-y).join(' ')}
      fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke"/>);
  const size=!preview?'':preview.kind==='circle'||preview.kind==='arc'?`radius ${preview.r.toFixed(1)} mm`:
    preview.kind==='line'?`length ${dist(preview.a,preview.b).toFixed(1)} mm`:
    `${Math.abs(preview.b[0]-preview.a[0])} × ${Math.abs(preview.b[1]-preview.a[1])} mm`;

  return (
    <div className="sketcher">
      <div className="tools">
        <label style={{margin:0,gap:6}}>Plane
          <select value={s.plane} disabled={s.entities.length>0} onChange={e=>setS({...s,plane:e.target.value as Sketch['plane']})}>
            <option>XY</option><option>XZ</option><option>YZ</option>
          </select>
        </label>
        {tools.map(t=><button key={t} aria-pressed={t===tool} onClick={()=>{setTool(t);setPicked([]);}}>{t}</button>)}
        <button disabled={!s.entities.length} onClick={()=>setS({...s,entities:s.entities.slice(0,-1)})}>Remove last</button>
        <button className="primary" onClick={()=>onFinish(s)}>Finish sketch</button>
        <button onClick={onCancel}>Cancel</button>
        <span>{hints[tool][picked.length]}. {size} ({hover[0].toFixed(0)}, {hover[1].toFixed(0)})</span>
      </div>
      <svg viewBox="-100 -75 200 150" onPointerDown={click} onPointerMove={e=>setHover(at(e))}>
        {Array.from({length:81},(_,i)=>(i-40)*5).map(v=>(
          <g key={v} stroke="var(--line)" strokeWidth={v%25?.15:.4}>
            <line x1={v} y1={-200} x2={v} y2={200}/><line x1={-200} y1={v} x2={200} y2={v}/>
          </g>))}
        <line x1={-200} y1={0} x2={200} y2={0} stroke="#e11d48" strokeWidth={.5}/>
        <line x1={0} y1={-200} x2={0} y2={200} stroke="#16a34a" strokeWidth={.5}/>
        {s.entities.map((e,i)=>draw(e,i,'#3b82f6'))}
        {preview&&draw(preview,'preview','#f59e0b')}
        <circle cx={hover[0]} cy={-hover[1]} r={1.2} fill="#f59e0b"/>
      </svg>
    </div>
  );
}
