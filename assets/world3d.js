import * as THREE from './vendor/three/three.module.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';

const vec=a=>new THREE.Vector3(...a);
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

export class World3D {
  constructor(container,onPick,onInspect){
    this.container=container;this.onPick=onPick;this.onInspect=onInspect;
    this.items=new Map();this.edges=new Map();this.active=true;this.animating=false;this.raf=0;this.selectedPointer=null;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color();
    this.camera=new THREE.PerspectiveCamera(35,1,.1,100);
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('aria-label','Объёмная сцена. Мышью можно вращать камеру.');
    this.renderer.domElement.setAttribute('role','img');
    container.prepend(this.renderer.domElement);container.dataset.renderer='three-webgl';
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);
    this.controls.enableDamping=false;this.controls.enableZoom=false;this.controls.enablePan=false;
    this.controls.minPolarAngle=.18;this.controls.maxPolarAngle=1.36;
    this.renderer.domElement.style.touchAction='pan-y';
    this.controls.addEventListener('start',()=>{this.cameraTween=null;});
    this.controls.addEventListener('change',()=>this.draw());
    this.scene.add(new THREE.HemisphereLight('#ffffff','#adadad',1.65));
    const light=new THREE.DirectionalLight('#ffffff',2.1);light.position.set(-5,12,8);light.castShadow=true;
    light.shadow.mapSize.set(1024,1024);light.shadow.camera.left=-10;light.shadow.camera.right=10;light.shadow.camera.top=10;light.shadow.camera.bottom=-10;light.shadow.camera.near=.5;light.shadow.camera.far=35;light.shadow.normalBias=.025;light.shadow.bias=-.0001;this.scene.add(light);
    const fill=new THREE.DirectionalLight('#eeeeee',.65);fill.position.set(8,4,-6);this.scene.add(fill);
    this.floor=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.ShadowMaterial({opacity:.085}));
    this.floor.rotation.x=-Math.PI/2;this.floor.position.y=-1.4;this.floor.receiveShadow=true;this.scene.add(this.floor);
    this.geometry=new THREE.BoxGeometry(1,1,1);
    this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();
    this.renderer.domElement.addEventListener('pointerdown',e=>{this.selectedPointer={x:e.clientX,y:e.clientY};});
    this.renderer.domElement.addEventListener('pointerup',e=>{
      const p=this.selectedPointer;this.selectedPointer=null;if(!p||Math.hypot(e.clientX-p.x,e.clientY-p.y)>6)return;
      const hit=this.hit(e);if(hit){if(Number.isInteger(hit.index))this.onPick?.(hit.index);this.onInspect?.(hit);}
    });
    this.renderer.domElement.addEventListener('pointermove',e=>{
      if(this.selectedPointer)return;const hit=this.hit(e);this.renderer.domElement.style.cursor=hit?'pointer':'grab';if(hit)this.onInspect?.(hit);
    });
    this.colorScheme=window.readerScheme || matchMedia('(prefers-color-scheme: dark)');
    this.onColorSchemeChange=()=>this.updateColors();
    this.colorScheme.addEventListener('change',this.onColorSchemeChange);
    this.updateColors();
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);
    this.resize();
  }
  hit(event){
    const rect=this.renderer.domElement.getBoundingClientRect();
    this.pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    this.raycaster.setFromCamera(this.pointer,this.camera);
    const meshes=[...this.items.values()].filter(i=>i.type==='mesh'&&i.mesh.visible&&i.mesh.material.opacity>.4&&Number.isFinite(i.data?.value)).map(i=>i.mesh);
    const hit=this.raycaster.intersectObjects(meshes,false)[0];return hit?.object.userData?.inspect||null;
  }
  resize(){
    const width=this.container.clientWidth||600,height=this.container.clientHeight||520;
    this.renderer.setSize(width,height,false);this.camera.aspect=width/height;this.camera.updateProjectionMatrix();
    if(this.spec)this.setCamera(this.spec.view,false);
    this.draw();
  }
  updateColors(){
    const paper=getComputedStyle(this.container).getPropertyValue('--scene-paper').trim()||'#ffffff';
    this.scene.background.set(paper);
    for(const label of this.spec?.labels||[])this.label(label);
    this.draw();
  }
  labelTexture(text,color,background,border){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    ctx.font='500 38px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
    const w=Math.ceil(ctx.measureText(text).width+32);canvas.width=Math.max(64,w);canvas.height=70;
    ctx.font='500 38px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
    ctx.fillStyle=background||'rgba(255,255,255,0.96)';ctx.fillRect(0,0,canvas.width,70);
    if(border!==false){ctx.strokeStyle=color;ctx.globalAlpha=.42;ctx.lineWidth=2;ctx.strokeRect(1,1,canvas.width-2,68);ctx.globalAlpha=1;}
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,canvas.width/2,36);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    texture.minFilter=THREE.LinearFilter;texture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
    return {texture,aspect:canvas.width/canvas.height};
  }
  label(spec){
    const id='label:'+spec.key;let item=this.items.get(id);
    const dark=this.colorScheme.matches&&!spec.background;
    const baseColor=spec.color||'#343434';
    const color=dark?new THREE.Color(baseColor).lerp(new THREE.Color('#ececec'),.70).getStyle():baseColor;
    const background=dark?this.scene.background.getStyle():spec.background;
    const signature=[spec.text,color,background,spec.border].join('|');
    if(!item){
      const mat=new THREE.MeshBasicMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat);mesh.rotation.x=-Math.PI/2;mesh.renderOrder=2;this.scene.add(mesh);
      item={type:'label',mesh,signature:null};this.items.set(id,item);
    }
    if(signature!==item.signature){
      item.mesh.material.map?.dispose();const t=this.labelTexture(spec.text,color,background,spec.border);
      item.mesh.material.map=t.texture;item.mesh.material.needsUpdate=true;item.aspect=t.aspect;item.signature=signature;
    }
    item.faceCamera=!!spec.faceCamera;
    if(!item.faceCamera)item.mesh.rotation.set(-Math.PI/2,0,0);
    const width=spec.height?Math.min(spec.width,spec.height*item.aspect):spec.width;
    return {item,target:{p:spec.p,size:[width,width/item.aspect,1],color:spec.color||'#ffffff',opacity:spec.opacity??1},initial:spec.p};
  }
  mesh(spec){
    const id='mesh:'+spec.key;let item=this.items.get(id);
    if(!item){
      const material=new THREE.MeshStandardMaterial({roughness:.78,metalness:0,transparent:true});
      const mesh=new THREE.Mesh(this.geometry,material);mesh.receiveShadow=true;this.scene.add(mesh);
      item={type:'mesh',mesh};this.items.set(id,item);
    }
    item.mesh.castShadow=spec.castShadow!==false;
    item.data=spec;item.mesh.userData.inspect={label:spec.label||spec.key,value:spec.value,index:spec.index,row:spec.row,column:spec.column};
    const emissive=spec.selected?new THREE.Color(spec.color).multiplyScalar(.22):new THREE.Color(0);item.mesh.material.emissive.copy(emissive);
    return {item,target:{p:spec.p,size:spec.size,color:spec.color,opacity:spec.opacity??1},initial:spec.from||spec.p};
  }
  set(spec,animate=true,moveCamera=true){
    this.spec=spec;const seen=new Set();
    this.container.setAttribute('aria-busy',String(animate));
    const items=[...spec.objects.map(o=>this.mesh(o)),...spec.labels.map(o=>this.label(o))];
    for(const {item,target,initial} of items){
      seen.add(item);
      if(!item.target){item.mesh.position.copy(vec(initial));item.mesh.scale.set(.01,.01,.01);item.mesh.material.opacity=0;if(item.type==='mesh')item.mesh.material.color.set(target.color);}
      item.start={p:item.mesh.position.clone(),size:item.mesh.scale.clone(),opacity:item.mesh.material.opacity,color:item.mesh.material.color.clone()};
      item.target={p:vec(target.p),size:vec(target.size),opacity:target.opacity,color:new THREE.Color(item.type==='label'?'#ffffff':target.color)};
      item.mesh.visible=true;
    }
    for(const item of this.items.values())if(!seen.has(item)){
      item.start={p:item.mesh.position.clone(),size:item.mesh.scale.clone(),opacity:item.mesh.material.opacity,color:item.mesh.material.color.clone()};
      item.target={p:item.mesh.position.clone().add(new THREE.Vector3(0,-.3,0)),size:item.mesh.scale.clone().multiplyScalar(.88),opacity:0,color:item.mesh.material.color.clone()};
    }
    this.setEdges(spec.lines);
    this.startTime=performance.now();this.duration=animate?1000:0;this.animating=true;
    if(moveCamera)this.setCamera(spec.view,animate);this.draw();
  }
  setEdges(specs){
    const ids=new Set(specs.map(s=>s.key));
    for(const [key,item]of this.edges)if(!ids.has(key)){item.group.visible=false;}
    for(const spec of specs){
      let item=this.edges.get(spec.key);
      if(!item){
        const group=new THREE.Group();this.scene.add(group);
        const material=new THREE.LineBasicMaterial({transparent:true,opacity:.65,color:spec.color});
        const line=new THREE.Line(new THREE.BufferGeometry(),material);group.add(line);
        const cone=new THREE.Mesh(new THREE.ConeGeometry(.038,.12,7),new THREE.MeshBasicMaterial({color:spec.color}));group.add(cone);
        const packet=new THREE.Mesh(new THREE.SphereGeometry(.043,8,6),new THREE.MeshBasicMaterial({color:spec.color}));group.add(packet);
        item={group,line,cone,packet,curve:null};this.edges.set(spec.key,item);
      }
      const a=vec(spec.a),b=vec(spec.b),mid=a.clone().add(b).multiplyScalar(.5);if(spec.via)mid.copy(vec(spec.via));else mid.y+=(spec.arc||.08);
      item.curve=new THREE.QuadraticBezierCurve3(a,mid,b);
      item.line.geometry.dispose();item.line.geometry=new THREE.BufferGeometry().setFromPoints(item.curve.getPoints(30));item.line.material.color.set(spec.color);
      item.cone.material.color.set(spec.color);item.cone.position.copy(b);
      const tangent=item.curve.getTangent(1).normalize();item.cone.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),tangent);
      item.packet.material.color.set(spec.color);item.packet.visible=!!spec.flow;item.flow=!!spec.flow;item.delay=spec.delay||0;item.group.visible=true;
    }
  }
  desiredCamera(view){
    const bounds=new THREE.Box3(),corners=[];
    const include=(p,half)=>{for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){const corner=p.clone().add(new THREE.Vector3(half.x*x,half.y*y,half.z*z));corners.push(corner);bounds.expandByPoint(corner);}};
    for(const object of this.spec?.objects||[])if(!view.portrait||object.opacity!==0)include(vec(object.p),vec(object.size).multiplyScalar(.5));
    for(const label of this.spec?.labels||[])if(!view.portrait||label.opacity!==0)include(vec(label.p),new THREE.Vector3(label.width/2,.05,Math.max(.16,label.width*.15)));
    const target=bounds.isEmpty()?vec(view.target):bounds.getCenter(new THREE.Vector3()).lerp(vec(view.target),view.portrait?0:.12);
    const direction=vec(view.eye).sub(vec(view.target)).normalize();
    const right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),direction).normalize();
    const up=new THREE.Vector3().crossVectors(direction,right).normalize();
    const tangent=Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2));
    let distance=4;
    for(const corner of corners){
      const p=corner.clone().sub(target),depth=p.dot(direction);
      distance=Math.max(distance,depth+Math.abs(p.dot(up))*1.10/tangent,depth+Math.abs(p.dot(right))*1.10/(tangent*this.camera.aspect));
    }
    return {p:target.clone().add(direction.multiplyScalar(distance)),target};
  }
  setCamera(view,animate){
    this.camera.fov=view.portrait?13:35;
    const desired=this.desiredCamera(view);this.camera.zoom=1;this.camera.updateProjectionMatrix();
    if(animate){this.container.setAttribute('aria-busy','true');this.cameraTween={from:this.camera.position.clone(),targetFrom:this.controls.target.clone(),to:desired.p,targetTo:desired.target,start:performance.now()};}
    else{this.camera.position.copy(desired.p);this.controls.target.copy(desired.target);this.camera.lookAt(desired.target);this.controls.update();this.cameraTween=null;}
  }
  reset(){if(this.spec){this.setCamera(this.spec.view,true);this.draw();}}
  zoom(factor){this.camera.zoom=THREE.MathUtils.clamp(this.camera.zoom*factor,.6,2.8);this.camera.updateProjectionMatrix();this.draw();}
  setActive(active){this.active=active;if(active)this.draw();else{cancelAnimationFrame(this.raf);this.raf=0;}}
  draw(){
    if(!this.active||this.raf)return;
    this.raf=requestAnimationFrame(now=>{this.raf=0;this.frame(now);});
  }
  frame(now){
    let more=false;
    if(this.animating){
      const t=this.duration?Math.min(1,(now-this.startTime)/this.duration):1,q=ease(t);
      for(const item of this.items.values())if(item.target){
        item.mesh.position.lerpVectors(item.start.p,item.target.p,q);item.mesh.scale.lerpVectors(item.start.size,item.target.size,q);
        item.mesh.material.opacity=THREE.MathUtils.lerp(item.start.opacity,item.target.opacity,q);
        item.mesh.material.color.lerpColors(item.start.color,item.target.color,q);item.mesh.visible=item.mesh.material.opacity>.005;
      }
      for(const item of this.edges.values())if(item.flow&&item.group.visible){
        const f=THREE.MathUtils.clamp((t-item.delay)/(1-item.delay),0,1);item.packet.position.copy(item.curve.getPoint(f));item.packet.visible=t<1;
      }
      more=t<1;this.animating=more;
    }
    if(this.cameraTween){
      const c=this.cameraTween,t=Math.min(1,(now-c.start)/1000),q=ease(t);
      this.camera.position.lerpVectors(c.from,c.to,q);this.controls.target.lerpVectors(c.targetFrom,c.targetTo,q);
      this.camera.lookAt(this.controls.target);if(t===1)this.cameraTween=null;else more=true;
    }
    for(const item of this.items.values())if(item.faceCamera)item.mesh.quaternion.copy(this.camera.quaternion);
    this.renderer.render(this.scene,this.camera);if(more)this.draw();else this.container.setAttribute('aria-busy','false');
  }
  dispose(){
    cancelAnimationFrame(this.raf);this.resizeObserver.disconnect();this.controls.dispose();
    this.colorScheme.removeEventListener('change',this.onColorSchemeChange);
    for(const item of this.items.values()){item.mesh.material.map?.dispose();item.mesh.material.dispose();if(item.type==='label')item.mesh.geometry.dispose();}
    for(const item of this.edges.values()){item.line.geometry.dispose();item.line.material.dispose();item.cone.geometry.dispose();item.cone.material.dispose();item.packet.geometry.dispose();item.packet.material.dispose();}
    this.geometry.dispose();this.renderer.dispose();
  }
}
