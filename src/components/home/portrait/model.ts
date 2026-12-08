import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { readManifest, type Organ, type XYZ } from './config';
import { createTranslucentArtToyBust } from './bust';
import { ORGAN_HOTSPOTS } from '../../../data/home3d';

function disposeAsset(asset:GLTF) {
  const geometries=new Set<T.BufferGeometry>(), materials=new Set<T.Material>(), textures=new Set<T.Texture>();
  const skeletons=new Set<T.Skeleton>();
  for (const scene of asset.scenes) scene.traverse(obj=>{
    if (!(obj instanceof T.Mesh)) return;
    geometries.add(obj.geometry);
    if(obj instanceof T.SkinnedMesh) skeletons.add(obj.skeleton);
    for(const mat of Array.isArray(obj.material)?obj.material:[obj.material]) materials.add(mat);
  });
  for(const mat of materials) for(const val of Object.values(mat)) if(val instanceof T.Texture) textures.add(val);
  const bitmaps=new Set<ImageBitmap>();
  textures.forEach(t=>{if(typeof ImageBitmap!=='undefined' && t.image instanceof ImageBitmap) bitmaps.add(t.image);t.dispose();});
  bitmaps.forEach(i=>i.close()); materials.forEach(m=>m.dispose()); geometries.forEach(g=>g.dispose()); skeletons.forEach(s=>s.dispose());
}

// A wrapper preserves authored pivots, skin transforms, camera tracks and relative scale.
function fit(object:T.Object3D, axis:'x'|'y', extent:number, position:XYZ, rotation:XYZ) {
  const pivot=new T.Group();
  pivot.rotation.set(...rotation.map(T.MathUtils.degToRad) as XYZ);
  pivot.add(object);
  const box=new T.Box3().setFromObject(pivot,true);
  const size=box.getSize(new T.Vector3())[axis];
  if (!Number.isFinite(size)||size<1e-6) throw Error('GLB contains no measurable surface');
  const center=box.getCenter(new T.Vector3()), scale=extent/size;
  pivot.scale.setScalar(scale);
  pivot.position.fromArray(position).addScaledVector(center,-scale);
  return pivot;
}

function ancestorMatches(obj:T.Object3D,names:string[],pattern:RegExp) {
  for(let parent:T.Object3D|null=obj;parent;parent=parent.parent) {
    if(names.length ? names.includes(parent.name) : pattern.test(parent.name)) return true;
  }
  return false;
}

const eyeName=(n:string)=>/eye/i.test(n) && !/brow|lid|lash|socket|shadow/i.test(n);
function findEyes(scene:T.Object3D, names:string[]) {
  const found:T.Object3D[]=[];
  scene.traverse(obj=>{
    if (!(obj instanceof T.Mesh || obj instanceof T.Group) || obj instanceof T.SkinnedMesh) return;
    if (!(names.length?names.includes(obj.name):eyeName(obj.name))) return;
    for(let p=obj.parent;p;p=p.parent) if(found.includes(p)) return;
    found.push(obj);
  });
  return found;
}

type State = (kind:'portrait'|'brain',source:'preview'|'glb'|'fallback')=>void;
export function createPortrait(onState:State, invalidate:()=>void) {
  const root=new T.Group(), preview=createTranslucentArtToyBust();
  root.add(preview.group);
  let config=readManifest(null);
  let brain=fit(preview.cortex,'x',config.brain.width,config.brain.position,config.brain.rotation);
  root.add(brain);
  const controller=new AbortController(), loader=new GLTFLoader();
  const assets:GLTF[]=[], restore:Array<()=>void>=[];
  const region={value:0}, left={value:0}, right={value:0}, inverse={value:new T.Matrix4()};
  const center={value:new T.Vector3()}, radii={value:new T.Vector3()}, brainCenter={value:new T.Vector3()};
  let eyeNodes=preview.eyes.map(obj=>({obj,rest:obj.quaternion.clone()}));
  let mixer:T.AnimationMixer|undefined, baked:T.PerspectiveCamera|undefined, duration=0;
  let customBrain=false;
  const nodes=new Map<Organ,T.Object3D>();
  const viewQuat=new T.Quaternion(), parentQuat=new T.Quaternion(), delta=new T.Quaternion(), euler=new T.Euler();

  // Modify copies only. On fused Meshy assets the dither mask only removes upper-skull fragments.
  // Opaque jersey, skin below the brow and the original texture/alpha settings retain their depth.
  function shade(mesh:T.Mesh, mode:'shell'|'brain') {
    const original=mesh.material;
    const clones=(Array.isArray(original)?original:[original]).map(material=>{
      const m=material.clone();
      m.onBeforeCompile=(shader,renderer)=>{
        material.onBeforeCompile(shader,renderer);
        Object.assign(shader.uniforms,{portraitInverse:inverse,cutCenter:center,cutRadii:radii,cutStrength:region,
          leftFocus:left,rightFocus:right,brainCenter});
        shader.vertexShader='varying vec3 portraitPoint; uniform mat4 portraitInverse;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nportraitPoint=(portraitInverse*modelMatrix*vec4(transformed,1.)).xyz;');
        shader.fragmentShader='varying vec3 portraitPoint; uniform vec3 cutCenter,cutRadii,brainCenter; uniform float cutStrength,leftFocus,rightFocus;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
          mode==='shell' ? `float mask=1.-smoothstep(.84,1.,length((portraitPoint-cutCenter)/cutRadii));
            float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(cutStrength*mask>grain) discard;
            #include <opaque_fragment>` : `float side=smoothstep(-.025,.025,portraitPoint.x-brainCenter.x);
            outgoingLight+=mix(vec3(.10,.19,.28)*leftFocus,vec3(.27,.14,.06)*rightFocus,side);
            #include <opaque_fragment>`);
      };
      m.customProgramCacheKey=()=>material.customProgramCacheKey()+':portrait-'+mode;
      return m;
    });
    mesh.material=Array.isArray(original)?clones:clones[0];
    restore.push(()=>{mesh.material=original;clones.forEach(m=>m.dispose());});
  }

  async function load(url:string, use:(asset:GLTF)=>void, kind:'portrait'|'brain') {
    try {
      const asset=await loader.loadAsync(url);
      if(controller.signal.aborted){disposeAsset(asset);return;}
      assets.push(asset);use(asset);onState(kind,'glb');
    } catch { if(!controller.signal.aborted) onState(kind,'fallback'); }
    if(!controller.signal.aborted) invalidate();
  }
  async function mount() {
    try {
      const response=await fetch('/models/manifest.json',{signal:controller.signal,cache:'no-cache'});
      if(!response.ok) return;
      config=readManifest(await response.json());
      if(controller.signal.aborted)return;
      center.value.fromArray(config.cranium.center);radii.value.fromArray(config.cranium.radii);
      brainCenter.value.fromArray(config.brain.position);
      root.remove(brain);brain=fit(preview.cortex,'x',config.brain.width,config.brain.position,config.brain.rotation);root.add(brain);
      if(config.brainModel) void load(config.brainModel, asset=>{
        const fitted=fit(asset.scene,'x',config.brain.width,config.brain.position,config.brain.rotation);
        asset.scene.traverse(o=>{if(o instanceof T.Mesh)shade(o,'brain');});
        root.remove(brain);root.add(fitted);brain=fitted;customBrain=true;
      },'brain');
      if(config.model) await load(config.model, asset=>{
        const model=asset.scene, fitted=fit(model,'y',config.portrait.height,config.portrait.position,config.portrait.rotation);
        eyeNodes=findEyes(model,config.eyes.names).map(obj=>({obj,rest:obj.quaternion.clone()}));
        const meshes:T.Mesh[]=[];
        model.traverse(o=>{if(o instanceof T.Mesh) meshes.push(o);});
        const heads=meshes.filter(m=>ancestorMatches(m,config.cranium.names,/cranium|skull|scalp|head/i));
        if(config.xray) for(const mesh of (heads.length||config.cranium.names.length ? heads:meshes)) {
          if(!ancestorMatches(mesh,config.eyes.names,/eye|brow|lash|brain/i)) shade(mesh,'shell');
        }
        ORGAN_HOTSPOTS.forEach((hs,i)=>{
          const named=config.anchors[hs.id]?.node;
          const node=named?model.getObjectByName(named):model.getObjectByName('focus-'+hs.id) ?? model.getObjectByName('focus-'+(i+1));
          if(node) nodes.set(hs.id,node);
        });
        const clip=asset.animations.find(a=>/camera/i.test(a.name) && a.duration>0);
        model.traverse(node=>{if(!baked && node instanceof T.PerspectiveCamera)baked=node;});
        if(clip && baked){mixer=new T.AnimationMixer(model);const action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();duration=clip.duration;}
        root.remove(preview.group);root.add(fitted);
      },'portrait');
      invalidate();
    } catch { if(!controller.signal.aborted) invalidate(); }
  }

  return {
    root,mount,
    anchor(id:Organ, defaultPos:XYZ, out:T.Vector3) {
      const override=config.anchors[id];
      if(!override?.position && nodes.has(id)) return nodes.get(id)!.getWorldPosition(out);
      return root.localToWorld(out.fromArray(override?.position ?? defaultPos));
    },
    sampleCamera(camera:T.PerspectiveCamera,t:number) {
      if(!mixer||!baked)return false;
      // Keep the final frame seekable when scrolling back from the last chapter.

      mixer.setTime(Math.min(t*duration,Math.max(0,duration-.00001)));
      baked.updateWorldMatrix(true,false);
      baked.getWorldPosition(camera.position);baked.getWorldQuaternion(camera.quaternion);
      camera.fov=baked.fov;return true;
    },
    focus(id:string,x:number,y:number,dt:number) {
      root.updateMatrixWorld(true); inverse.value.copy(root.matrixWorld).invert();
      const k=1-Math.exp(-10*dt);
      left.value=T.MathUtils.lerp(left.value,Number(id==='research'),k);
      right.value=T.MathUtils.lerp(right.value,Number(id==='projects'),k);
      region.value=(1-config.cranium.opacity)*Math.max(left.value,right.value);
      preview.craniumMat.opacity=.23-.12*Math.max(left.value,right.value);
      if(!customBrain){preview.leftBrainMat.emissiveIntensity=.14+left.value*.65;preview.rightBrainMat.emissiveIntensity=.14+right.value*.65;}
      euler.set(-T.MathUtils.degToRad(config.eyes.pitch)*y,T.MathUtils.degToRad(config.eyes.yaw)*x,0,'YXZ');
      viewQuat.setFromEuler(euler);
      for(const {obj,rest} of eyeNodes){
        obj.parent!.getWorldQuaternion(parentQuat);
        delta.copy(parentQuat).invert().multiply(viewQuat).multiply(parentQuat).multiply(rest);
        obj.quaternion.slerp(delta,k);
      }
    },
    dispose() {
      controller.abort();
      if(mixer){mixer.stopAllAction();mixer.uncacheRoot(mixer.getRoot());}
      restore.forEach(fn=>fn());assets.forEach(disposeAsset);preview.dispose();
    }
  };
}
