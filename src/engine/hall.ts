import * as THREE from 'three';
import { glb, texture } from './assets';
import { bakedLight, G } from './shaders';
import { clockDial, toTexture } from './canvases';

/** The banking hall: modelled for this project, lit once in Cycles, and shown with that baked light. */
export async function loadHall() {
  const T = (n: string, srgb = false) => texture(`${n}.webp`, { srgb, repeat: true, aniso: 8 });
  const [g, lm, floorC, floorR, verde, cream, black, stoneC, stoneN, plaster, walnutC, walnutN, brush, leatherN, weaveN, boxC, boxN] = await Promise.all([
    glb('room.glb'), texture('lightmap.webp', { mip: false }), T('floor_c', true), T('floor_r'), T('verde_c', true), T('cream_c', true), T('black_c', true), T('stone_c', true), T('stone_n'), T('plaster_c', true), T('walnut_c', true), T('walnut_n'), T('brush_r'), T('leather_n'), T('weave_n'), T('boxes_c', true), T('boxes_n')]);
  lm.minFilter = lm.magFilter = THREE.LinearFilter;
  const S = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const nrm = (v: number) => new THREE.Vector2(v, -v);
  const dial = toTexture(clockDial());
  const M: Record<string, THREE.MeshStandardMaterial> = {
    floor: S({ map: floorC, roughnessMap: floorR, roughness: 1 }), verde: S({ map: verde, roughness: 0.24 }), cream: S({ map: cream, roughness: 0.42 }), black: S({ map: black, roughness: 0.24 }),
    stone: S({ map: stoneC, normalMap: stoneN, normalScale: nrm(0.8), roughness: 0.8 }), plaster: S({ map: plaster, roughness: 0.92 }), walnut: S({ map: walnutC, normalMap: walnutN, normalScale: nrm(0.14), roughness: 0.36 }),
    boxes: S({ map: boxC, normalMap: boxN, normalScale: nrm(1), roughness: 0.42, metalness: 0.75 }), leather: S({ color: 0x1f3a30, normalMap: leatherN, normalScale: nrm(0.6), roughness: 0.55 }), cloth: S({ color: 0x5a1422, normalMap: weaveN, normalScale: nrm(0.5), roughness: 0.95 }),
    steel: S({ color: 0x8c8e92, roughness: 0.34, metalness: 0.85, roughnessMap: brush }), dark: S({ color: 0x16171a, roughness: 0.5 }), greenglass: S({ color: 0x0b4a34, roughness: 0.08, emissive: 0x0a5c3c, emissiveIntensity: 0.35 }),
    paper: S({ color: 0xe6e0cd, roughness: 0.9 }), soil: S({ color: 0x1d140e, roughness: 1 }), lampglow: S({ color: 0x000000, emissive: 0xffc98a, emissiveIntensity: 5.2 }),
  };
  const metal: Record<string, THREE.MeshStandardMaterial> = {
    brass: S({ color: 0xc89a4e, roughness: 0.26, metalness: 1 }), steel: S({ color: 0x9a9da2, roughness: 0.3, metalness: 1, roughnessMap: brush }), darkmetal: S({ color: 0x17181b, roughness: 0.45, metalness: 0.8 }), dark: S({ color: 0x111113, roughness: 0.5 }),
  };
  const root = new THREE.Group(); let floor: THREE.Mesh | null = null; const solid: THREE.Mesh[] = [];
  for (const [k, m] of Object.entries(M)) if (k !== 'lampglow') bakedLight(m, lm, { floor: k === 'floor', cut: k === 'boxes' });
  g.scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = []; g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const owner = (o: THREE.Object3D | null): string => { while (o) { if (/^(hall|metal|leaves|backdrop)/.test(o.name)) return o.name.match(/^[a-z]+/)![0]; o = o.parent; } return ''; };
  for (const m of meshes) {
    const own = owner(m), name = (m.material as THREE.Material).name; m.matrixAutoUpdate = false;
    if (own === 'hall') {
      m.material = M[name] ?? M.dark; m.receiveShadow = true; m.castShadow = name !== 'floor' && name !== 'lampglow'; solid.push(m); if (name === 'floor') { floor = m; }
      if (name === 'paper') paintDial(m, dial, lm);
    } else if (own === 'metal') { m.material = metal[name] ?? metal.brass; m.castShadow = true; m.receiveShadow = true; }
    else if (own === 'leaves') { m.material = leafMat(); m.castShadow = true; m.receiveShadow = true; }
    else { m.material = skyMat(name); m.castShadow = false; }
    const mw = m.matrixWorld.clone(); root.add(m); m.matrix.copy(mw); m.matrixWorld.copy(mw); m.matrixWorldNeedsUpdate = false;
  }
  return { root, floor: floor!, solid, lm };
}

/** The clock face is one disc of the 'paper' primitive: give everything on the north wall up there the dial instead. */
function paintDial(m: THREE.Mesh, dial: THREE.Texture, lm: THREE.Texture) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xe6e0cd, roughness: 0.6 }); bakedLight(mat, lm); const base = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'dial';
  mat.onBeforeCompile = (s, r) => { base.call(mat, s, r); s.uniforms.uDial = { value: dial };
    s.fragmentShader = s.fragmentShader.replace('#include <lightmap_pars_fragment>', 'uniform sampler2D uDial;\n#include <lightmap_pars_fragment>').replace('#include <map_fragment>', `
      { vec3 w = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz; if( w.y>4.2 && w.z<-7. ){ vec2 d=(w.xy-vec2(0.,4.92))/.96; vec4 q=texture2D(uDial,vec2(.5+d.x,.5-d.y)); diffuseColor.rgb=q.rgb; } }`); };
  m.material = mat;
}

const leafMat = () => {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vL;').replace('#include <map_fragment>', `
      float ed=abs(vL.x-.5)*2.; float band=sin(vL.y*46.+sin(ed*5.)*1.7+sin(vL.y*19.)*1.4)*.5+.5; vec3 g=mix(vec3(.016,.052,.024),vec3(.075,.145,.062),smoothstep(.35,.75,band)); g=mix(g,vec3(.32,.33,.10),smoothstep(.80,.90,ed)); diffuseColor.rgb=g;`);
    s.vertexShader = s.vertexShader.includes('attribute vec2 uv') ? s.vertexShader : s.vertexShader;
  };
  m.defines = { ...(m.defines ?? {}), USE_UV: '' };
  return m;
};

/** What lies beyond the windows: a pale morning street to the west and south, a dark service lane to the east. */
function skyMat(name: string) {
  const lane = name === 'lanewall';
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uPolice: G.police },
    vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; uniform float uPolice;
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 c;
        ${lane ? `vec2 b=vec2(w.z*4.,w.y*12.); b.x+=.5*mod(floor(b.y),2.); vec2 q=fract(b); float m=smoothstep(.0,.06,q.x)*smoothstep(1.,.94,q.x)*smoothstep(.0,.14,q.y)*smoothstep(1.,.86,q.y); c=mix(vec3(.05,.047,.043),vec3(.13,.075,.055)*(.7+.6*h(floor(b))),m)*(.5+.18*w.y); c+=vec3(.05,.16,1.)*uPolice*(1.1+1.6*exp(-abs(w.z-3.4)*.55))*(.25+m*.6);`
        : `float t=clamp((w.y+1.)/8.,0.,1.); float u=abs(w.x)>11.?w.z:w.x; float roof=2.7+1.1*step(.42,fract(u*.115+.13))+.7*step(.6,fract(u*.31)); float b=smoothstep(roof+.05,roof-.05,w.y); vec2 g=vec2(u*1.05,w.y*1.15); vec2 f=fract(g); float win=step(.28,f.x)*step(f.x,.72)*step(.25,f.y)*step(f.y,.8);
          vec3 sky=mix(vec3(1.35,1.28,1.12),vec3(.95,1.12,1.42),t)*2.7; vec3 bl=mix(vec3(.62,.60,.58),vec3(.40,.44,.50),win)*(1.1+.25*n(g*.7)); c=mix(sky,bl*1.55,b);`}
        gl_FragColor=vec4(c,1.); }` });
}
