import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {STLExporter} from 'three/examples/jsm/exporters/STLExporter.js';
import {points,Feature,MeshData,Sketch} from './document';

export function createScene(el:HTMLElement,onSelect:(id:string|null)=>void){
  THREE.Object3D.DEFAULT_UP.set(0,0,1);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(35,1,1,2000);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(devicePixelRatio);el.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xdfe6ff,0x20233a,2));
  const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(60,-80,120);scene.add(sun);
  const grid=new THREE.GridHelper(400,40,0x8890a8,0x8890a8);
  grid.material.transparent=true;grid.material.opacity=.22;grid.rotation.x=Math.PI/2;
  scene.add(grid,new THREE.AxesHelper(120));
  const parts=new THREE.Group();scene.add(parts);
  type Part=THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  const byId=new Map<string,Part>();

  const view=(name:string)=>{
    const d:Record<string,[number,number,number]>={Iso:[120,-160,110],Front:[0,-230,15],Right:[230,0,15],Top:[0,-.1,240]};
    camera.position.set(...d[name]);controls.target.set(0,0,10);controls.update();
  };
  view('Iso');

  let down=[0,0];
  renderer.domElement.onpointerdown=e=>{down=[e.clientX,e.clientY];};
  renderer.domElement.onpointerup=e=>{
    if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>4) return;
    const r=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
    onSelect(ray.intersectObjects(parts.children)[0]?.object.name??null);
  };
  const resize=new ResizeObserver(()=>{
    renderer.setSize(el.clientWidth,el.clientHeight);
    camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();
  });
  resize.observe(el);
  renderer.setAnimationLoop(()=>renderer.render(scene,camera));

  const lines=new THREE.Group();scene.add(lines);
  const ink=new THREE.LineBasicMaterial({color:0x3b82f6});
  return {
    syncSketches(sketches:Sketch[]){
      for(const l of lines.children) (l as THREE.Line).geometry.dispose();
      lines.clear();
      for(const s of sketches) for(const e of s.entities){
        const pts=points(e).map(([u,v])=>s.plane==='XY'?new THREE.Vector3(u,v,0):
          s.plane==='XZ'?new THREE.Vector3(u,0,v):new THREE.Vector3(0,u,v));
        lines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),ink));
      }
    },
    view,
    toggleGrid:()=>{grid.visible=!grid.visible;},
    sync(features:Feature[],meshes:Record<string,MeshData>,selected:string|null){
      for(const [id,m] of byId) if(!meshes[id]||!features.some(f=>f.id===id)){
        parts.remove(m);m.geometry.dispose();m.material.dispose();byId.delete(id);
      }
      for(const f of features){
        const data=meshes[f.id];
        if(!data) continue;
        let m=byId.get(f.id);
        if(!m){
          m=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({metalness:.55,roughness:.38}));
          m.name=f.id;parts.add(m);byId.set(f.id,m);
        }
        if(m.userData.data!==data){
          const g=new THREE.BufferGeometry();
          g.setAttribute('position',new THREE.BufferAttribute(data.pos,3));
          g.setIndex(new THREE.BufferAttribute(data.idx,1));
          g.computeVertexNormals();
          m.geometry.dispose();m.geometry=g;m.userData.data=data;
        }
        m.position.set(...f.position);
        m.material.color.set(f.color);
        m.material.emissive.set(f.id===selected?0x142a66:0);
      }
    },
    exportSTL(){
      parts.updateMatrixWorld(true);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([new STLExporter().parse(parts)]));
      a.download='Part.stl';a.click();URL.revokeObjectURL(a.href);
    },
    dispose(){resize.disconnect();renderer.setAnimationLoop(null);renderer.dispose();controls.dispose();renderer.domElement.remove();},
  };
}
