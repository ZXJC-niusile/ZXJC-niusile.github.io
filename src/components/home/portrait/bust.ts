import * as THREE from 'three';
/**
 * Generates an Argentina #10 sky-blue & white vertical striped jersey texture
 * for the sculptural preview bust before the user drops in their personal `me.glb`.
 */
function createArgentinaJerseyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#6CB4EE';
    const stripeW = 34;
    for (let x = 0; x < 512; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, 512);
    }
    ctx.fillStyle = '#1B2A4A';
    ctx.fillRect(0, 0, 512, 26);
    // Gold AFA crest accent + #10 chest number
    ctx.save();
    ctx.translate(303, 145);
    ctx.scale(.48,1);
    ctx.fillStyle = '#173754';
    ctx.beginPath();
    ctx.roundRect(-13,-15,26,30,6);
    ctx.fill();

    ctx.fillStyle='#d5b579';
    ctx.fillRect(-7,-8,14,3);ctx.fillRect(-7,-1,14,3);ctx.fillRect(-4,6,8,3);ctx.restore();
    ctx.save();ctx.translate(256,245);ctx.scale(.38,1);
    ctx.fillStyle = '#142038';
    ctx.font = '700 88px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('10', 0, 0);ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a sculpted 3D cerebral hemisphere with organic gyri ridges
 * so the Left Brain (Research) and Right Brain (Projects & OSS) are clearly visible
 * through the translucent frosted-glass cranium.
 */
export function createBrainHemisphere(
  side: -1 | 1,
  baseColor: number,
  emissiveColor: number,
  disposables: Array<{ dispose: () => void }>
): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: emissiveColor,
    emissiveIntensity: 0.24,
    roughness: 0.42,
    metalness: 0.08,
  });
  disposables.push(mat);

  // Shallow continuous sulci leave a legible silhouette through the shell.
  const geo = new THREE.SphereGeometry(1, 96, 64);
  const vertices = geo.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const fold = Math.sin(12 * z + 4 * x + 2.8 * Math.sin(3.4*y - 1.8*x));
    const groove = 0.11 * Math.exp(-10 * fold * fold);
    const r = 1 - groove + 0.025 * Math.sin(7*y+4*z);
    vertices.setXYZ(i, x*r, y*r, z*r);
  }
  geo.computeVertexNormals();
  const lobe = new THREE.Mesh(geo, mat);
  lobe.position.set(side*.114, .565, .035);
  lobe.scale.set(.111,.153,.197);
  lobe.rotation.z = -side*.1;
  group.add(lobe);
  disposables.push(geo);

  return { group, mat };
}

/**
 * Builds the designer-toy 3D bust featuring:
 * - Translucent frosted-glass upper cranium revealing glowing 3D Left & Right Brain hemispheres
 * - Sculpted Ears (Experience), Trackable Eyes (Life)
 * - Argentina #10 striped football jersey
 */
export function createTranslucentArtToyBust(): {
  group: THREE.Group;
  cortex: THREE.Group;
  eyes: THREE.Object3D[];
  leftBrainMat: THREE.MeshStandardMaterial;
  rightBrainMat: THREE.MeshStandardMaterial;
  craniumMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const claySkin = new THREE.MeshStandardMaterial({
    color: 0xd3a487,
    roughness: 0.72,
    metalness: 0.02,
  });

  // Translucent frosted crystal-resin upper skull dome (reveals 3D Left & Right Brain inside!)
  const craniumMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4edf1,
    roughness: 0.32,
    metalness: 0.02,
    transmission: 0,
    clearcoat: 0.9,
    ior: 1.44,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
  });

  craniumMat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      `float rimLight=pow(1.-abs(dot(normalize(normal), normalize(vViewPosition))),2.8);
       outgoingLight+=vec3(.52,.70,.75)*rimLight;
       diffuseColor.a=min(1., diffuseColor.a+.38*rimLight);
       #include <opaque_fragment>`);
  };

  const jerseyTex = createArgentinaJerseyTexture();
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    roughness: 0.78,
    metalness: 0.02,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    color: 0xfbfaf7,
    roughness: 0.18,
    metalness: 0.05,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    roughness: 0.15,
    metalness: 0.1,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.85,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: 0xd6a687,
    roughness: 0.78,
  });

  disposables.push(claySkin, craniumMat, jerseyTex, jerseyMat, scleraMat, irisMat, browMat, earInnerMat);

  // Torso / Shoulders in Argentina #10 jersey
  const profile = [[0,-.95],[.46,-.95],[.49,-.91],[.51,-.55],[.58,-.29],
    [.59,-.23],[.55,-.17],[.40,-.12],[.22,-.07],[.15,-.045]];
  const torsoGeo = new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([r,y])=>new THREE.Vector2(r,y))).getPoints(72),80);
  const uv = torsoGeo.attributes.uv, pos = torsoGeo.attributes.position;
  for (let i=0;i<uv.count;i++) uv.setY(i,(pos.getY(i)+.95)/.905);
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.scale.z = .64;
  torso.rotation.y = Math.PI;
  group.add(torso);
  disposables.push(torsoGeo);
  const collarGeo = new THREE.TorusGeometry(.155,.018,12,48);
  const collar = new THREE.Mesh(collarGeo, browMat);
  collar.rotation.x = Math.PI/2;
  collar.scale.y=.78;
  collar.position.y=-.045;
  group.add(collar);
  disposables.push(collarGeo);

  // A short turned base grounds the jersey as a studio maquette.
  const footGeo = new THREE.CylinderGeometry(.475,.495,.044,72);
  const footMat = new THREE.MeshStandardMaterial({color:0x23343d,metalness:.38,roughness:.38});
  const foot = new THREE.Mesh(footGeo,footMat);
  foot.scale.z=.64;foot.position.y=-.96;group.add(foot);
  disposables.push(footGeo,footMat);

  // Neck
  const neckGeo = new THREE.CylinderGeometry(0.145, 0.175, 0.34, 32);
  const neck = new THREE.Mesh(neckGeo, claySkin);
  neck.position.set(0, 0.02, 0.0);
  group.add(neck);
  disposables.push(neckGeo);

  // Lower Face (opaque matte-clay jaw/cheeks/eyes zone up to brow line)
  const lowerHeadGeo = new THREE.SphereGeometry(
    0.38,
    48,
    36,
    0,
    Math.PI * 2,
    Math.PI * 0.42,
    Math.PI * 0.58
  );
  const faceVertices = lowerHeadGeo.attributes.position;
  for(let i=0;i<faceVertices.count;i++){
    const y=faceVertices.getY(i);
    const jaw=1-.17*THREE.MathUtils.smoothstep(-y,.05,.36);
    faceVertices.setX(i,faceVertices.getX(i)*jaw);
  }
  lowerHeadGeo.computeVertexNormals();
  const lowerHead = new THREE.Mesh(lowerHeadGeo, claySkin);
  lowerHead.position.set(0, 0.36, 0.03);
  lowerHead.scale.set(0.92, 1.08, 0.95);
  group.add(lowerHead);
  disposables.push(lowerHeadGeo);

  // Inner Cranial Base Rim (clean sculptural separation ring between clay face and crystal skull dome)
  const rimGeo = new THREE.TorusGeometry(0.345, 0.012, 12, 48);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.15 });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(0, 0.465, 0.03);
  rim.rotation.x = Math.PI * 0.5;
  rim.scale.set(0.92, 0.95, 1);
  group.add(rim);
  disposables.push(rimGeo, rimMat);

  // Sculpted 3D Left Brain (Research — Analytical Cobalt) & Right Brain (Projects/OSS — Creative Coral/Teal)
  const leftBrain = createBrainHemisphere(-1, 0x4c88ad, 0x285780, disposables);
  const rightBrain = createBrainHemisphere(1, 0xc78866, 0x844733, disposables);
  const cortex = new THREE.Group();
  cortex.add(leftBrain.group, rightBrain.group);

  // Translucent Frosted Glass Cranium Dome (rendered over the brains so you can see right through!)
  const upperDomeGeo = new THREE.SphereGeometry(
    0.388,
    48,
    32,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.46
  );
  const upperDome = new THREE.Mesh(upperDomeGeo, craniumMat);
  upperDome.position.set(0, 0.36, 0.03);
  upperDome.scale.set(0.93, 1.1, 0.96);
  upperDome.renderOrder = 2;
  group.add(upperDome);
  disposables.push(upperDomeGeo);

  // Sculpted Ears with inner helix detail (Anchor 01: Experience)
  const earGeo = new THREE.SphereGeometry(0.084, 24, 20);
  const earInnerGeo = new THREE.TorusGeometry(0.04, 0.012, 10, 20, Math.PI * 1.35);

  const makeEar = (side: -1 | 1) => {
    const earGrp = new THREE.Group();
    const outer = new THREE.Mesh(earGeo, claySkin);
    outer.scale.set(0.55, 1.18, 0.78);
    const inner = new THREE.Mesh(earInnerGeo, earInnerMat);
    inner.position.set(side * 0.025, 0, 0.01);
    inner.rotation.y = side * Math.PI * 0.45;
    earGrp.add(outer, inner);
    earGrp.position.set(side * 0.355, 0.31, 0.0);
    return earGrp;
  };
  group.add(makeEar(-1), makeEar(1));
  disposables.push(earGeo, earInnerGeo);

  // Nose
  const noseGeo = new THREE.CapsuleGeometry(0.036, 0.07, 8, 16);
  const nose = new THREE.Mesh(noseGeo, claySkin);
  nose.position.set(0, 0.31, 0.38);
  nose.rotation.x = -0.18;
  group.add(nose);
  disposables.push(noseGeo);

  // Independent Trackable Eyes (Anchor 04: Life)
  const eyeGeo = new THREE.SphereGeometry(0.056, 24, 20);
  const pupilGeo = new THREE.SphereGeometry(0.029, 20, 16);
  const catchGeo = new THREE.SphereGeometry(0.009, 10, 10);
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  disposables.push(eyeGeo, pupilGeo, catchGeo, catchMat);

  const makeEye = (x: number, name: string) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(x, 0.37, 0.335);

    const ball = new THREE.Mesh(eyeGeo, scleraMat);
    const pupil = new THREE.Mesh(pupilGeo, irisMat);
    pupil.position.set(0, 0, 0.038);
    const catchlight = new THREE.Mesh(catchGeo, catchMat);
    catchlight.position.set(0.012, 0.012, 0.058);

    pivot.add(ball, pupil, catchlight);
    return pivot;
  };

  const eyeL = makeEye(-0.125, 'eye_L');
  const eyeR = makeEye(0.125, 'eye_R');
  group.add(eyeL, eyeR);

  // Eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.016, 0.095, 6, 12);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.125, 0.45, 0.345);
  browL.rotation.z = Math.PI * 0.5 + 0.08;
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.125, 0.45, 0.345);
  browR.rotation.z = Math.PI * 0.5 - 0.08;
  group.add(browL, browR);
  disposables.push(browGeo);

  // Subtle confident smile
  const mouthGeo = new THREE.TorusGeometry(0.068, 0.012, 10, 24, Math.PI * 0.72);
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x9b5a4a, roughness: 0.65 });
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.position.set(0, 0.215, 0.355);
  mouth.rotation.z = Math.PI * 1.14;
  mouth.rotation.x = 0.25;
  group.add(mouth);
  disposables.push(mouthGeo, mouthMat);

  return {
    group,
    cortex,
    eyes: [eyeL, eyeR],
    leftBrainMat: leftBrain.mat,
    rightBrainMat: rightBrain.mat,
    craniumMat,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

