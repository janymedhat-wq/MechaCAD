import {useEffect,useRef,useState} from 'react';
import type {Object3D} from 'three';
import {createScene,Kind} from './scene';

const kinds:Kind[]=['Box','Cylinder','Sphere','Cone','Torus'];
const later=['Extrude','Revolve','Sweep','Loft','Fillet','Chamfer','Hole','Pattern','Mirror'];
const nav=['Design','Sketch','Features','Assembly','Drawings','History','Settings'];
const colors=['#aab0cc','#60a5fa','#2563eb','#e11d48','#f59e0b','#34d399'];

export default function App(){
  const host=useRef<HTMLDivElement>(null);
  const api=useRef<ReturnType<typeof createScene>>();
  const [sel,setSel]=useState<Object3D|null>(null);
  const [,redraw]=useState(0);
  const [kernel,setKernel]=useState('Loading OpenCascade…');
  useEffect(()=>{
    api.current=createScene(host.current!,setSel);
    const worker=new Worker(new URL('./kernel.worker.ts',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(data.error) return setKernel('Kernel error: '+data.error);
      api.current?.addKernel(data.pos,data.idx);
      setKernel('Kernel solid ready');
    };
    worker.onerror=e=>setKernel('Worker failed: '+e.message);
    return ()=>{worker.terminate();api.current?.dispose();};
  },[]);
  return (
    <div className="app">
      <header>
        <b>MechCAD</b><span>Bracket_Design</span><span role="status">{kernel}</span>
        <button className="primary" onClick={()=>api.current?.exportSTL()}>Export STL</button>
      </header>
      <nav>{nav.map((n,i)=><button key={n} className={i?'':'on'} disabled={i>0}>{n}</button>)}</nav>
      <main>
        <div className="canvas" ref={host}/>
        <aside className="left">
          <h2>Create feature</h2>
          <div className="grid">
            {kinds.map(k=><button key={k} onClick={()=>api.current?.add(k)}>{k}</button>)}
            {later.map(k=><button key={k} disabled title="Needs the geometry kernel">{k}</button>)}
          </div>
        </aside>
        <aside className="right">
          <h2>Properties</h2>
          {sel?<>
            {(['x','y','z'] as const).map(a=>(
              <label key={a}>Position {a.toUpperCase()} (mm)
                <input type="number" value={Math.round(sel.position[a]*100)/100}
                  onChange={e=>{sel.position[a]=Number(e.target.value);redraw(n=>n+1);}}/>
              </label>))}
            <div className="swatches">{colors.map(c=>
              <button key={c} aria-label={'Color '+c} style={{background:c}} onClick={()=>api.current?.color(c)}/>)}</div>
            <button onClick={()=>api.current?.remove()}>Delete part</button>
          </>:<p>Click a part to edit it.</p>}
        </aside>
        <div className="views">
          {['Iso','Front','Right','Top'].map(v=><button key={v} onClick={()=>api.current?.view(v)}>{v}</button>)}
          <button onClick={()=>api.current?.toggleGrid()}>Grid</button>
        </div>
      </main>
    </div>
  );
}
