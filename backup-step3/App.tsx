import {useEffect,useRef,useState} from 'react';
import {createScene} from './scene';
import {check,defaults,newFeature,Doc,Feature,MeshData,Type} from './document';

const colors=['#aab0cc','#60a5fa','#2563eb','#e11d48','#f59e0b','#34d399'];
const first=newFeature('box',1);
first.params.holeRadius=8;

export default function App(){
  const host=useRef<HTMLDivElement>(null);
  const api=useRef<ReturnType<typeof createScene>>();
  const worker=useRef<Worker>();
  const rev=useRef(0);
  const count=useRef(1);
  const [doc,setDoc]=useState<Doc>({version:1,features:[first]});
  const [sel,setSel]=useState<string|null>(null);
  const [meshes,setMeshes]=useState<Record<string,MeshData>>({});
  const [errors,setErrors]=useState<Record<string,string>>({});
  const [status,setStatus]=useState('Loading OpenCascade…');

  useEffect(()=>{
    api.current=createScene(host.current!,setSel);
    const w=new Worker(new URL('./kernel.worker.ts',import.meta.url),{type:'module'});
    w.onmessage=({data})=>{
      if(data.rev!==rev.current) return;
      if(data.fatal) return setStatus('Kernel error: '+data.fatal);
      setMeshes(data.meshes);setErrors(data.errors);setStatus('Ready');
    };
    w.onerror=e=>setStatus('Worker failed: '+e.message);
    worker.current=w;
    return ()=>{w.terminate();api.current?.dispose();};
  },[]);

  // rebuild solids only when shape parameters change
  const shapes=JSON.stringify(doc.features.map(({id,type,params})=>({id,type,params})));
  useEffect(()=>{
    worker.current!.postMessage({rev:++rev.current,features:JSON.parse(shapes)});
  },[shapes]);
  useEffect(()=>api.current?.sync(doc.features,meshes,sel),[doc,meshes,sel]);

  const f=doc.features.find(x=>x.id===sel);
  const update=(next:Feature)=>{
    const bad=check(next);
    if(bad) return setStatus(bad);
    setStatus('Ready');
    setDoc(d=>({...d,features:d.features.map(x=>x.id===next.id?next:x)}));
  };
  const add=(type:Type)=>{
    const n=newFeature(type,++count.current);
    setDoc(d=>({...d,features:[...d.features,n]}));setSel(n.id);
  };
  const field=(label:string,value:number,set:(v:number)=>void)=>(
    <label key={f!.id+label+value}>{label}
      <input type="number" defaultValue={value}
        onBlur={e=>{
          const v=e.target.value===''?NaN:Number(e.target.value);
          if(v!==value) set(v);
        }}
        onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur();}}/>
    </label>);

  return (
    <div className="app">
      <header>
        <b>MechCAD</b><span role="status">{status}</span>
        <button className="primary" onClick={()=>api.current?.exportSTL()}>Export STL</button>
      </header>
      <nav>{['Design','Sketch','Features','Assembly','Drawings','History','Settings'].map((n,i)=>
        <button key={n} className={i?'':'on'} disabled={i>0}>{n}</button>)}</nav>
      <main>
        <div className="canvas" ref={host}/>
        <aside className="left">
          <h2>Create feature</h2>
          <div className="grid">
            {(Object.keys(defaults) as Type[]).map(t=><button key={t} onClick={()=>add(t)}>{t}</button>)}
          </div>
          <h2 style={{marginTop:16}}>Feature tree</h2>
          {doc.features.map(x=>(
            <button key={x.id} aria-pressed={x.id===sel} onClick={()=>setSel(x.id)}
              style={{display:'block',width:'100%',marginBottom:4,borderColor:x.id===sel?'#4f7df9':undefined}}>
              {x.name}{errors[x.id]?' (failed)':''}
            </button>))}
        </aside>
        <aside className="right">
          <h2>Properties</h2>
          {f?<>
            <label>Name<input value={f.name} onChange={e=>update({...f,name:e.target.value})}/></label>
            {Object.entries(f.params).map(([k,v])=>field(k,v,n=>update({...f,params:{...f.params,[k]:n}})))}
            {['X','Y','Z'].map((a,i)=>field('Position '+a,f.position[i],n=>{
              if(!Number.isFinite(n)) return;
              const position:Feature['position']=[...f.position];position[i]=n;update({...f,position});
            }))}
            <div className="swatches">{colors.map(c=>
              <button key={c} aria-label={'Color '+c} style={{background:c}} onClick={()=>update({...f,color:c})}/>)}</div>
            {errors[f.id]&&<p>{errors[f.id]}</p>}
            <button onClick={()=>{setDoc(d=>({...d,features:d.features.filter(x=>x.id!==f.id)}));setSel(null);}}>Delete feature</button>
          </>:<p>Select a feature to edit it.</p>}
        </aside>
        <div className="views">
          {['Iso','Front','Right','Top'].map(v=><button key={v} onClick={()=>api.current?.view(v)}>{v}</button>)}
          <button onClick={()=>api.current?.toggleGrid()}>Grid</button>
        </div>
      </main>
    </div>
  );
}
