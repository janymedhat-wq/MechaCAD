// @ts-nocheck  (OpenCascade bindings are loosely typed)
import factory from 'opencascade.js/dist/opencascade.full.js';
import wasmUrl from 'opencascade.js/dist/opencascade.full.wasm?url';

// A 40 x 30 x 15 mm block with a 16 mm hole through it
function makeSolid(oc){
  const box=new oc.BRepPrimAPI_MakeBox_3(new oc.gp_Pnt_3(-20,-15,0),40,30,15).Shape();
  const cyl=new oc.BRepPrimAPI_MakeCylinder_1(8,15).Shape();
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

(async()=>{
  try{
    const oc=await factory({locateFile:()=>wasmUrl});
    self.postMessage(tessellate(oc,makeSolid(oc)));
  }catch(e){
    self.postMessage({error:String(e?.message??e)});
  }
})();
