import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {STLExporter} from 'three/examples/jsm/exporters/STLExporter.js';

const V=(x:number,y:number)=>new THREE.Vector2(x,y);
const hole=(x:number,y:number,r:number)=>new THREE.Path().absarc(x,y,r,0,Math.PI*2,true);
const extrude=(s:THREE.Shape,depth:number)=>new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:48});

function bracket(mat:THREE.Material){
  const g=new THREE.Group();
  const p=new THREE.Shape();
  p.moveTo(-34,-20);p.lineTo(34,-20);p.quadraticCurveTo(40,-20,40,-14);p.lineTo(40,14);
  p.quadraticCurveTo(40,20,34,20);p.lineTo(-34,20);p.quadraticCurveTo(-40,20,-40,14);
  p.lineTo(-40,-14);p.quadraticCurveTo(-40,-20,-34,-20);
  for(const x of [-31,31]) for(const y of [-11,11]) p.holes.push(hole(x,y,3.5));
  g.add(new THREE.Mesh(extrude(p,8),mat));
  // upright lug: drawn in XY, then stood up into XZ
  const l=new THREE.Shape([V(-16,8),V(16,8),V(16,44)]);
  l.absarc(0,44,16,0,Math.PI,false);l.lineTo(-16,8);
  l.holes.push(hole(0,44,9));
  const upright=(s:THREE.Shape,t:number)=>{
    const m=new THREE.Mesh(extrude(s,t),mat);m.rotation.x=Math.PI/2;m.position.y=t/2;g.add(m);
  };
  upright(l,14);
  for(const d of [-1,1]) upright(new THREE.Shape([V(16*d,8),V(27*d,8),V(16*d,36)]),4);
  return g;
}

export type Kind='Box'|'Cylinder'|'Sphere'|'Cone'|'Torus';

export function createScene(el:HTMLElement,onSelect:(o:THREE.Object3D|null)=>void){
  THREE.Object3D.DEFAULT_UP.set(0,0,1);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(35,1,1,2000);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(devicePixelRatio);el.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xdfe6ff,0x20233a,2));
  const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(60,-80,120);scene.add(sun);
  const grid=new THREE.GridHelper(400,40,0x343a55,0x242940);grid.rotation.x=Math.PI/2;
  scene.add(grid,new THREE.AxesHelper(120));
  const material=()=>new THREE.MeshStandardMaterial({color:0xaab0cc,metalness:.55,roughness:.38});
  const parts=new THREE.Group();scene.add(parts);
  parts.add(bracket(material()));

  const view=(name:string)=>{
    const d:Record<string,[number,number,number]>={Iso:[120,-160,110],Front:[0,-230,25],Right:[230,0,25],Top:[0,-.1,240]};
    camera.position.set(...d[name]);controls.target.set(0,0,22);controls.update();
  };
  view('Iso');

  let selected:THREE.Object3D|null=null;
  const glow=(o:THREE.Object3D|null,c:number)=>o?.traverse(m=>{
    if(m instanceof THREE.Mesh) m.material.emissive.set(c);
  });
  const select=(o:THREE.Object3D|null)=>{glow(selected,0);selected=o;glow(o,0x142a66);onSelect(o);};
  let down=[0,0];
  renderer.domElement.onpointerdown=e=>{down=[e.clientX,e.clientY];};
  renderer.domElement.onpointerup=e=>{
    if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>4) return;
    const r=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();
    ray.setFromCamera(V((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
    let o:THREE.Object3D|null=ray.intersectObjects(parts.children,true)[0]?.object??null;
    while(o&&o.parent!==parts) o=o.parent;
    select(o);
  };

  const resize=new ResizeObserver(()=>{
    renderer.setSize(el.clientWidth,el.clientHeight);
    camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();
  });
  resize.observe(el);
  renderer.setAnimationLoop(()=>renderer.render(scene,camera));

  return {
    addKernel(pos:Float32Array,idx:Uint32Array){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
      geo.setIndex(new THREE.BufferAttribute(idx,1));
      geo.computeVertexNormals();
      const m=new THREE.Mesh(geo,material());
      m.position.set(-75,0,0);parts.add(m);
    },
    view,
    toggleGrid:()=>{grid.visible=!grid.visible;},
    add(kind:Kind){
      const geo={
        Box:()=>new THREE.BoxGeometry(20,20,20),
        Cylinder:()=>new THREE.CylinderGeometry(10,10,20,48).rotateX(Math.PI/2),
        Sphere:()=>new THREE.SphereGeometry(10,48,32),
        Cone:()=>new THREE.ConeGeometry(10,20,48).rotateX(Math.PI/2),
        Torus:()=>new THREE.TorusGeometry(10,3,24,64),
      }[kind]();
      const m=new THREE.Mesh(geo,material());
      m.position.set(60,0,kind==='Torus'?3:10);parts.add(m);select(m);
    },
    remove(){const o=selected;if(o){select(null);parts.remove(o);}},
    color(c:string){selected?.traverse(m=>{if(m instanceof THREE.Mesh) m.material.color.set(c);});},
    exportSTL(){
      parts.updateMatrixWorld(true);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([new STLExporter().parse(parts)]));
      a.download='Bracket_Design.stl';a.click();URL.revokeObjectURL(a.href);
    },
    dispose(){resize.disconnect();renderer.setAnimationLoop(null);renderer.dispose();controls.dispose();renderer.domElement.remove();},
  };
}
