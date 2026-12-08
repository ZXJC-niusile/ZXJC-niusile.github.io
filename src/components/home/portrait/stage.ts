import { placeTarget, type Point } from './placement';
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HOME_3D_CHAPTERS as chapters, ORGAN_HOTSPOTS, SOCIAL_STICKERS } from '../../../data/home3d';
import { createPortrait } from './model';

type Source = 'preview'|'glb'|'fallback';
const clamp=T.MathUtils.clamp;
export function mountStage(host:HTMLElement,onSource:(kind:'portrait'|'brain',value:Source)=>void) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'default'});
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-hidden','true');
  host.prepend(canvas);
  renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.9;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(35,1,.04,80);
  const room=new RoomEnvironment(), pmrem=new T.PMREMGenerator(renderer);
  const environment=pmrem.fromScene(room,.05);
  room.dispose();pmrem.dispose();scene.environment=environment.texture;scene.environmentIntensity=.5;
  scene.add(new T.HemisphereLight(0xfff1df,0x586767,1.15));
  for(const [color,power,x,y,z] of [[0xffebd3,2.4,-3,4,4],[0xa8c9e7,.78,3,1,2],[0xb0e5ff,2.3,2,3,-3]]) {
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
  }
  const model=createPortrait(onSource,wake);
  scene.add(model.root);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), coarse=matchMedia('(pointer: coarse)');
  let width=1,height=1, ratio=Math.min(devicePixelRatio,coarse.matches?1.25:1.65), slowFrames=0;
  let target=0,progress=0,active='hero',hover='',paused=false,visible=true,lost=false,ended=false;
  let frame=0,previous=0,elapsed=0, projectedAt=-Infinity,dirty=true;
  const pointer=new T.Vector2(), gaze=new T.Vector2();
  const positionA=new T.Vector3(),positionB=new T.Vector3(),lookA=new T.Vector3(),lookB=new T.Vector3();
  const eye=new T.Vector3(),aim=new T.Vector3(),v=new T.Vector3(),offset=new T.Vector3();
  const controls=ORGAN_HOTSPOTS.map(h=>({
    h,button:host.querySelector<HTMLElement>('[data-organ="'+h.id+'"]')!,
    line:host.querySelector<SVGLineElement>('[data-leader="'+h.id+'"]')!,
  }));
  const stickers=SOCIAL_STICKERS.map(st=>({st,link:host.querySelector<HTMLElement>('[data-sticker="'+st.id+'"]')!}));
  const abort=new AbortController(),options={signal:abort.signal};

  function pose(index:number, pos:T.Vector3, look:T.Vector3) {
    const chapter=chapters[index];
    pos.fromArray(chapter.camera.pos);look.fromArray(chapter.camera.lookAt);
    const hotspot=ORGAN_HOTSPOTS.find(h=>h.id===chapter.id);
    if(hotspot){
      model.anchor(hotspot.id,hotspot.anchor3D,offset);
      offset.sub(v.fromArray(hotspot.anchor3D));pos.add(offset);look.add(offset);
    } else {look.y=-.085;pos.y=.10;pos.z=3.62;}
  }
  function project(){
    const occupied:Point[]=[];
    for(const {h,button,line} of controls) {
      model.anchor(h.id,h.anchor3D,v).project(camera);
      const raw={x:(1+v.x)*width/2,y:(1-v.y)*height/2};
      const point=placeTarget(raw,occupied,width,height);occupied.push(point);
      button.style.left=point.x+'px';button.style.top=point.y+'px';
      line.setAttribute('x1',String(clamp(raw.x,0,width)));line.setAttribute('y1',String(clamp(raw.y,0,height)));
      line.setAttribute('x2',String(point.x));line.setAttribute('y2',String(point.y));
      line.style.opacity=v.z>=-1 && v.z<=1 && Math.hypot(point.x-raw.x,point.y-raw.y)>9?'1':'0';
    }
    for(const {st,link} of stickers){
      model.root.localToWorld(v.fromArray(st.anchor3D)).project(camera);
      link.style.left=(v.x+1)*50+'%';link.style.top=(1-v.y)*50+'%';
      link.hidden=Math.abs(v.x)>.9 || Math.abs(v.y)>.9 || Math.abs(v.z)>1;
    }
  }
  function draw(time:number) {
    frame=0;
    if(ended||lost||!visible||document.hidden)return;
    const dynamic=!paused&&!reduced.matches;
    const interval=coarse.matches?1000/30:1000/45;
    if(dynamic && !dirty && previous && time-previous<interval-1){wake();return;}
    const delta=previous?(time-previous)/1000:1/30;
    if(delta>.085 && delta<.5 && dynamic)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);
    if(slowFrames>10 && ratio>.85){ratio=Math.max(.85,ratio-.25);renderer.setPixelRatio(ratio);slowFrames=0;}
    const dt=Math.min(.08,delta);previous=time;
    const k=dynamic?1-Math.exp(-dt*9):1;
    progress+=(target-progress)*k;gaze.lerp(pointer,k);if(dynamic)elapsed+=dt;
    if(Math.abs(target-progress)<.0001)progress=target;
    const a=Math.min(chapters.length-2,Math.floor(progress)), b=a+1;
    const t=T.MathUtils.smoothstep(progress-a,.09,.91);
    model.root.rotation.y=.14+(dynamic ? .035*Math.sin(elapsed*.38) : 0);
    model.root.updateMatrixWorld(true);
    if(!model.sampleCamera(camera,progress/(chapters.length-1))){
      pose(a,positionA,lookA);pose(b,positionB,lookB);
      eye.lerpVectors(positionA,positionB,t);aim.lerpVectors(lookA,lookB,t);
      const wide=width/height<.92?1.16:1;
      eye.sub(aim).multiplyScalar(wide);eye.x+=dynamic?gaze.x*.065:0;eye.y+=dynamic?gaze.y*.035:0;eye.add(aim);
      camera.position.copy(eye);camera.lookAt(aim);camera.fov=T.MathUtils.lerp(chapters[a].camera.fov,chapters[b].camera.fov,t);
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    model.focus(hover||active,dynamic?gaze.x:0,dynamic?gaze.y:0,dynamic?dt:1);
    renderer.render(scene,camera);
    if(dirty || time-projectedAt>=48 || !dynamic){project();projectedAt=time;}
    dirty=false;
    if(dynamic)wake();
  }
  function wake(){ if(!frame&&!ended&&!lost&&visible&&!document.hidden)frame=requestAnimationFrame(draw); }
  function redraw(){dirty=true;wake();}
  const resize=new ResizeObserver(()=>{
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);camera.aspect=width/height;
    renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);redraw();
  });resize.observe(host);
  function stop(){cancelAnimationFrame(frame);frame=0;previous=0;}
  const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)redraw();else stop();});intersection.observe(host);
  host.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||paused||reduced.matches)return;
    const box=host.getBoundingClientRect();pointer.set(2*(e.clientX-box.left)/width-1,1-2*(e.clientY-box.top)/height);
  },options);
  host.addEventListener('pointerleave',()=>pointer.set(0,0),options);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():redraw(),options);
  reduced.addEventListener('change',redraw,options);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;stop();host.dataset.render='static';},options);
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;host.dataset.render='live';redraw();},options);
  host.dataset.render='live';
  void model.mount();redraw();
  return {
    seek(value:number,id:string){target=value;active=id;redraw();},
    hover(id:string){hover=id;redraw();},
    pause(value:boolean){paused=value;stop();redraw();},
    dispose(){ended=true;stop();abort.abort();intersection.disconnect();resize.disconnect();model.dispose();environment.dispose();renderer.dispose();canvas.remove();}
  };
}
