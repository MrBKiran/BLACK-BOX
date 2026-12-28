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
    floor: S({ color: 0xece6da, map: floorC, roughnessMap: floorR, roughness: 1 }), verde: S({ map: verde, roughness: 0.24 }), cream: S({ map: cream, roughness: 0.42 }), black: S({ map: black, roughness: 0.24 }),
    stone: S({ map: stoneC, normalMap: stoneN, normalScale: nrm(0.8), roughness: 0.8 }), plaster: S({ map: plaster, roughness: 0.92 }), walnut: S({ map: walnutC, normalMap: walnutN, normalScale: nrm(0.14), roughness: 0.36 }),
    boxes: S({ map: boxC, normalMap: boxN, normalScale: nrm(1), roughness: 0.42, metalness: 0.75 }), leather: S({ color: 0x1b3029, normalMap: leatherN, normalScale: nrm(0.35), roughness: 0.5 }), cloth: S({ color: 0x5a1422, normalMap: weaveN, normalScale: nrm(0.5), roughness: 0.95 }),
    steel: S({ color: 0x8c8e92, roughness: 0.34, metalness: 0.85, roughnessMap: brush }), dark: S({ color: 0x16171a, roughness: 0.5 }), greenglass: S({ color: 0x0b4a34, roughness: 0.08, emissive: 0x0a5c3c, emissiveIntensity: 0.35 }),
    paper: S({ color: 0xe6e0cd, roughness: 0.9 }), soil: S({ color: 0x1d140e, roughness: 1 }), lampglow: S({ color: 0x000000, emissive: 0xffc98a, emissiveIntensity: 5.2 }),
  };
  const metal: Record<string, THREE.MeshStandardMaterial> = {
    brass: S({ color: 0xb98f4f, roughness: 0.30, metalness: 1, roughnessMap: brush }), steel: S({ color: 0x9a9da2, roughness: 0.3, metalness: 1, roughnessMap: brush }), darkmetal: S({ color: 0x17181b, roughness: 0.45, metalness: 0.8 }), dark: S({ color: 0x111113, roughness: 0.5 }),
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
      float fb(vec2 p){ return n(p)*.5+n(p*2.1+7.)*.27+n(p*4.3+3.)*.15+n(p*8.9)*.08; }
      void main(){ vec3 c;
        ${lane ? `// an alley: weathered brick, soot under the ledges, a drainpipe, and one blue lamp turning somewhere to the left
          vec2 b=vec2(w.z/.225,w.y/.075); float row=floor(b.y); b.x+=.5*mod(row,2.)+.06*sin(row*1.7); vec2 id=floor(b),q=fract(b); vec2 aw=fwidth(b)*1.2+.001; vec2 e=min(q,1.-q)*vec2(.225,.075); float far=clamp(max(aw.x,aw.y)*1.1,0.,1.);
          float edge=min(e.x,e.y)+(.0022*(n(w.zy*120.)-.5)), m=mix(smoothstep(.0035,.0068+fwidth(edge),edge),.84,far); float r1=h(id),r2=h(id+17.);
          vec3 br=mix(vec3(.150,.066,.046),vec3(.092,.052,.044),r1); br=mix(br,vec3(.165,.100,.070),step(.86,r2)); br=mix(br,vec3(.045,.034,.032),step(.93,r1)); br*=.78+.44*fb(w.zy*vec2(9.,14.)+r1*9.);
          vec3 mo=vec3(.135,.125,.112)*(.7+.5*n(w.zy*30.)); c=mix(mo,br,m); float soot=smoothstep(.35,.85,fb(vec2(w.z*1.7,w.y*.35)+2.)); c*=mix(1.,.45,soot); c=mix(c,c*vec3(.72,.86,.66),smoothstep(1.4,.2,w.y)*.6);
          float px=abs(w.z-1.05)-.055; float pipe=smoothstep(.004,-.004,px); float s1=clamp((w.z-.995)/.11,0.,1.); vec3 pc=vec3(.040,.045,.048)*(.4+2.2*pow(sin(3.14159*s1),2.)); c=mix(c*(1.-.45*smoothstep(.13,.0,px)*(1.-pipe)),pc,pipe);
          c*=(.62+.20*w.y); vec2 lp=vec2(3.7,2.6); float d=length((w.zy-lp)*vec2(.55,.8)); vec3 blue=vec3(.10,.26,1.); float lit=exp(-d*d*.55)*1.5+.22; c+=blue*uPolice*lit*(.10+1.9*dot(c,vec3(.5)));`
        : `// a pale street, nearly burnt out by the morning: a terrace with cornices and sash windows, and a taller block lost in the haze behind it
          float t=clamp((w.y+1.)/8.,0.,1.); bool side=abs(w.x)>11.; float u=side?w.z:w.x; vec3 sky=mix(vec3(1.42,1.30,1.10),vec3(.98,1.12,1.36),t)*2.9; c=sky;
          float u2=u*.62+3.; float r0=4.1+1.5*step(.45,h(vec2(floor(u2*.21),4.)))+.4*step(.5,fract(u2*.55)); float b0=smoothstep(r0+.10,r0-.10,w.y); vec2 f0=fract(vec2(u2*2.4,w.y*2.1)); float w0=smoothstep(.22,.32,f0.x)*smoothstep(.78,.68,f0.x)*smoothstep(.2,.3,f0.y)*smoothstep(.85,.75,f0.y); c=mix(c,mix(sky*.86,vec3(.92,.96,1.05),.55)*(1.-.10*w0),b0*.85);
          float k=floor(u/3.1), fu=fract(u/3.1); float roof=2.75+.55*h(vec2(k,1.)); float b1=smoothstep(roof+.03,roof-.03,w.y); vec3 wall=mix(vec3(.80,.74,.66),vec3(.70,.70,.68),h(vec2(k,2.)))*(.94+.12*fb(vec2(u,w.y)*3.)); wall*=1.-.30*smoothstep(.018,.0,abs(w.y-roof+.16))-.18*smoothstep(.012,.0,abs(w.y-roof+.34)); wall*=mix(.72,1.,smoothstep(.0,.02,min(fu,1.-fu)));
          vec2 g=vec2(fu*3.,(w.y+.35)/.98); vec2 f=fract(g); float hx=abs(f.x-.5),hy=abs(f.y-.52); float fr=smoothstep(.235,.225,hx)*smoothstep(.335,.325,hy), gl=smoothstep(.205,.195,hx)*smoothstep(.305,.295,hy); gl*=1.-smoothstep(.016,.008,abs(f.x-.5))-smoothstep(.02,.01,abs(f.y-.52))*step(.016,abs(f.x-.5)); float sill=smoothstep(.27,.26,hx)*smoothstep(.02,.012,abs(f.y-.165)); vec3 gc=mix(vec3(.30,.34,.38),vec3(.86,.95,1.05),smoothstep(.2,.9,f.y+.35*n(floor(g)+f*1.3))); gc=mix(gc,vec3(.82,.76,.66),step(.72,h(floor(g)+k*7.))*step(.45,f.y)); wall=mix(wall,vec3(.93,.91,.87),max(fr,sill)); wall*=1.-.25*smoothstep(.05,.0,f.y-.86)*step(.86,f.y)*step(hx,.24); wall=mix(wall,gc,clamp(gl,0.,1.));
          c=mix(c,mix(wall*1.55,sky*.80,.20+.10*t),b1); float road=smoothstep(-.10,-.4,w.y); c=mix(c,vec3(1.25,1.2,1.12),road*.8);`}
        gl_FragColor=vec4(c,1.); }` });
}
