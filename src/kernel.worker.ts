// @ts-nocheck  (OpenCascade bindings are loosely typed)
import factory from 'opencascade.js/dist/opencascade.full.js';
import wasmUrl from 'opencascade.js/dist/opencascade.full.wasm?url';

function makeSolid(oc,{type,params:p}){
  if(type==='cylinder') return new oc.BRepPrimAPI_MakeCylinder_1(p.radius,p.height).Shape();
  if(type==='sphere') return new oc.BRepPrimAPI_MakeSphere_1(p.radius).Shape();
  if(type==='cone') return new oc.BRepPrimAPI_MakeCone_1(p.bottomRadius,p.topRadius,p.height).Shape();
  if(type==='torus') return new oc.BRepPrimAPI_MakeTorus_1(p.ringRadius,p.tubeRadius).Shape();
  const box=new oc.BRepPrimAPI_MakeBox_3(new oc.gp_Pnt_3(-p.width/2,-p.depth/2,0),p.width,p.depth,p.height).Shape();
  if(!p.holeRadius) return box;
  const cyl=new oc.BRepPrimAPI_MakeCylinder_1(p.holeRadius,p.height).Shape();
  return new oc.BRepAlgoAPI_Cut_3(box,cyl,new oc.Message_ProgressRange_1()).Shape();
}

function tessellate(oc,shape){
  new oc.BRepMesh_IncrementalMesh_2(shape,0.1,false,0.3,false);
  const pos=[],idx=[];
  const ex=new oc.TopExp_Explorer_2(shape,oc.TopAbs_ShapeEnum.TopAbs_FACE,oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
  for(;ex.More();ex.Next()){
    const face=oc.TopoDS.Face_1(ex.Current());
    const loc=new oc.TopLoc_Location_1();
    const handle=oc.BRep_Tool.Triangulation(face,loc,0);
    if(handle.IsNull()) continue;
    const tri=handle.get(),base=pos.length/3,trsf=loc.Transformation();
    for(let i=1;i<=tri.NbNodes();i++){
      const p=tri.Node(i).Transformed(trsf);
      pos.push(p.X(),p.Y(),p.Z());
    }
    const flip=face.Orientation_1()===oc.TopAbs_Orientation.TopAbs_REVERSED;
    for(let i=1;i<=tri.NbTriangles();i++){
      const t=tri.Triangle(i);
      const a=base+t.Value(1)-1,b=base+t.Value(2)-1,c=base+t.Value(3)-1;
      idx.push(a,flip?c:b,flip?b:c);
    }
  }
  return {pos:new Float32Array(pos),idx:new Uint32Array(idx)};
}

const kernel=factory({locateFile:()=>wasmUrl});
self.onmessage=async({data})=>{
  const meshes={},errors={};
  try{
    const oc=await kernel;
    for(const f of data.features){
      try{meshes[f.id]=tessellate(oc,makeSolid(oc,f));}
      catch(e){errors[f.id]=String(e?.message??e);}
    }
    self.postMessage({rev:data.rev,meshes,errors});
  }catch(e){
    self.postMessage({rev:data.rev,fatal:String(e?.message??e)});
  }
};
