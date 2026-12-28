import * as THREE from 'three';
import { G } from './shaders';

/** How each person's clothes catch the light. `weave` is how coarse the cloth is, `fold` how strongly the folds show. */
export interface Cloth { weave: number; leather?: number; rough: number; fold: number; fuzz: number; lift: number }
export const CLOTH: Record<string, Cloth> = {
  voss: { weave: 1.0, rough: 0.92, fold: 1.45, fuzz: 0.4, lift: 1 }, ines: { weave: 0.25, leather: 0.8, rough: 0.62, fold: 1.35, fuzz: 0.12, lift: 0.6 }, dom: { weave: 0.8, rough: 0.94, fold: 1.4, fuzz: 0.6, lift: 0.6 },
  theo: { weave: 0.5, rough: 0.80, fold: 1.7, fuzz: 0.4, lift: 1.2 }, wren: { weave: 0.9, rough: 0.90, fold: 1.5, fuzz: 0.45, lift: 0.4 }, pell: { weave: 0.5, rough: 0.84, fold: 1.6, fuzz: 0.35, lift: 1.3 },
  maya: { weave: 0.5, rough: 0.82, fold: 1.7, fuzz: 0.4, lift: 1.3 }, leo: { weave: 1.0, rough: 0.95, fold: 1.4, fuzz: 0.6, lift: 0.5 },
  walter: { weave: 0.6, rough: 0.9, fold: 1.5, fuzz: 0.4, lift: 0.7 }, grace: { weave: 1.2, rough: 0.96, fold: 1.4, fuzz: 0.75, lift: 0.9 }, marcus: { weave: 0.9, rough: 0.92, fold: 1.5, fuzz: 0.4, lift: 0.7 }, arjun: { weave: 0.7, rough: 0.93, fold: 1.5, fuzz: 0.6, lift: 0.8 },
  nina: { weave: 0.9, rough: 0.9, fold: 1.5, fuzz: 0.45, lift: 0.7 }, helen: { weave: 0.5, rough: 0.82, fold: 1.6, fuzz: 0.4, lift: 1.1 }, kit: { weave: 0.45, rough: 0.84, fold: 1.7, fuzz: 0.3, lift: 0.8 }, samuel: { weave: 0.6, rough: 0.84, fold: 1.6, fuzz: 0.4, lift: 1.2 },
};
export const PLAIN: Cloth = { weave: 0.7, rough: 0.9, fold: 1.5, fuzz: 0.45, lift: 0.8 };

/** One small tile, made here: red is woven cloth, green is leather grain, blue is skin. */
let tile: THREE.DataTexture | null = null;
function grain() {
  if (tile) return tile; const S = 256, d = new Uint8Array(S * S * 4); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cells = (n: number) => { const p = Array.from({ length: n * n }, () => [rnd(), rnd()]); return (x: number, y: number) => { const fx = x * n, fy = y * n, ix = Math.floor(fx), iy = Math.floor(fy); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const [u, v] = p[((iy + j + n) % n) * n + ((ix + i + n) % n)], q = Math.hypot(ix + i + u - fx, iy + j + v - fy); if (q < a) { b = a; a = q; } else if (q < b) b = q; } return [a, b - a]; }; };
  const big = cells(26), fine = cells(48), pore = cells(38);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, th = 40, cx = u * th, cy = v * th, ix = Math.floor(cx), iy = Math.floor(cy), over = (ix + iy) % 4 < 2, r = over ? Math.abs((cy % 1) - 0.5) : Math.abs((cx % 1) - 0.5), w = Math.sqrt(Math.max(0, 1 - 4 * r * r)) * (over ? 1 : 0.82);
    const L = big(u, v), F = fine(u, v), K = pore(u, v), o = (y * S + x) * 4; d[o] = 255 * (0.12 + 0.80 * w + 0.08 * rnd()); d[o + 1] = 255 * Math.min(1, 0.25 + 0.75 * Math.min(1, L[1] * 3.2) * (0.75 + 0.25 * Math.min(1, F[1] * 3))); d[o + 2] = 255 * Math.min(1, 0.35 + 0.5 * Math.min(1, F[1] * 2.6) + 0.35 * Math.min(1, K[0] * 3) - 0.2); d[o + 3] = 255;
  }
  tile = new THREE.DataTexture(d, S, S); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.magFilter = THREE.LinearFilter; tile.minFilter = THREE.LinearMipmapLinearFilter; tile.generateMipmaps = true; tile.anisotropy = 4; tile.needsUpdate = true; return tile;
}

/** Marks the vertices that move with certain bones, so the shader knows a hand or an eye when it sees one. */
export function mark(m: THREE.SkinnedMesh, name: string, which: RegExp) { const hit = m.skeleton.bones.map((b) => which.test(b.name)), g = m.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, a = new Float32Array(J.count); for (let i = 0; i < a.length; i++) { let h = 0, t = 1e-6; for (let c = 0; c < 4; c++) { const w = W.getComponent(i, c); t += w; if (hit[J.getComponent(i, c)]) h += w; } a[i] = h / t; } g.setAttribute(name, new THREE.BufferAttribute(a, 1)); }

const RED = 'vec3(.34,.10,.05)';
export function personMaterial(part: string, c: Cloth, gloves: boolean, map: THREE.Texture | null, normal: THREE.Texture | null) {
  const hair = part === 'opacity', head = part === 'head', body = part === 'body', equip = part === 'equip', mat = new THREE.MeshPhysicalMaterial({ name: part, roughness: 1, metalness: 0, map });
  if (normal) { mat.normalMap = normal; const k = head ? 1.15 : body ? c.fold : 1; mat.normalScale.set(k, -k); }
  if (hair) { mat.alphaTest = 0.42; mat.side = THREE.DoubleSide; mat.roughness = 0.56; mat.alphaToCoverage = true; mat.specularIntensity = 0.7; }
  if (head) { mat.roughness = 0.50; mat.specularIntensity = 0.62; }
  if (body) { mat.roughness = c.rough; mat.specularIntensity = 0.55; mat.sheen = c.fuzz; mat.sheenRoughness = 0.62; mat.sheenColor.set(0x716c64); }
  if (equip) mat.roughness = 0.5;
  const f = (x: number) => x.toFixed(3), skinArea = head ? '1.' : body && !gloves ? 'smoothstep(.45,.6,vHand)' : '0.';
  mat.customProgramCacheKey = () => ['person', part, gloves, c.weave, c.leather ?? 0, c.lift].join();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uOwn: G.own, uFill: G.fill, uFillDir: G.fillDir, uGrain: { value: grain() } });
    const V = 'varying vec3 vRest, vRestN; varying float vHand, vEye;';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aHand, aEye; ${V}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position; vRestN=normal; vHand=aHand; vEye=aEye;');
    let F = s.fragmentShader.replace('#include <common>', `#include <common>\n${V} uniform float uOwn; uniform vec3 uFill, uFillDir; uniform sampler2D uGrain; float pSkin;
      /* fine surface detail laid on in the person's own standing pose, so it neither stretches nor slides */
      vec2 pUV(float k){ vec3 a=abs(vRestN); return (a.x>a.y&&a.x>a.z?vRest.zy:a.y>a.z?vRest.xz:vRest.xy)*k; }
      vec3 pBump(vec3 n,vec3 p,float h){ vec3 sx=dFdx(p), sy=dFdy(p); vec3 r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-g); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(length(vViewPosition)<uOwn*(.88+.12*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))) discard;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        pSkin=${skinArea}; float pDist=length(vViewPosition);
        ${head ? '{ vec3 soft=texture2D(map,vMapUv,3.2).rgb; diffuseColor.rgb=mix(diffuseColor.rgb,soft,.32); }' : ''}
        ${body ? `{ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); float cloth=1.-pSkin; diffuseColor.rgb+=cloth*${f(0.016 * c.lift)}*(1.-smoothstep(0.,.10,l))*(vec3(.75)+.5*normalize(diffuseColor.rgb+1e-4)); }` : ''}
        ${gloves && body ? 'float gk=smoothstep(.42,.55,vHand); { float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0175,.017,.018)+l*.04,gk); }' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${head ? 'roughnessFactor=mix(roughnessFactor,.07,smoothstep(.5,.9,vEye));' : ''} ${gloves && body ? 'roughnessFactor=mix(roughnessFactor,.40,gk);' : ''} ${body && !gloves ? 'roughnessFactor=mix(roughnessFactor,.52,pSkin);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${head || body ? `{ float near=1.-smoothstep(1.2,3.4,pDist); if(near>.01){ vec3 w=texture2D(uGrain,pUV(${head ? '26.' : 'mix(13.,26.,pSkin)'})).rgb, w2=texture2D(uGrain,pUV(21.)).rgb;
          float h=mix(${c.leather ? `mix(w.r*.00012*${f(c.weave)},w2.g*.00034*${f(c.leather)},.85)` : `w.r*.00026*${f(c.weave)}`},w.b*.00010,pSkin)${gloves && body ? '; h=mix(h,w2.g*.00030,gk)' : ''}; normal=normalize(mix(normal,pBump(normal,-vViewPosition,h),near)); } }` : ''}`)
      // light passes a little way through skin, so it turns red where the light runs out
      .replace('#include <lights_physical_pars_fragment>', `${THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color; float pRaw = dot( geometryNormal, directLight.direction ); vec3 pSoft = clamp( ( pRaw + ${RED} ) / ( ( 1. + ${RED} ) * ( 1. + ${RED} ) ), 0., 1. );`).replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'reflectedLight.directDiffuse += mix( irradiance, pSoft * directLight.color, pSkin ) * BRDF_Lambert( material.diffuseColor );')}`)
      // in a close-up, a soft light from beside the camera and a thin one along the edges
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        { float d=dot(geometryNormal,uFillDir); vec3 wr=clamp((d+.35+pSkin*${RED})/(1.35),0.,1.); irradiance+=uFill*wr*wr*PI; float e=1.-saturate(dot(geometryNormal,geometryViewDir)); irradiance+=uFill*.55*pow(e,3.)*PI; radiance+=uFill*.30*pow(clamp(dot(reflect(-geometryViewDir,geometryNormal),uFillDir),0.,1.),6.); }`);
    if (gloves && body) F = F.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.sheenColor*=1.-.92*gk;');
    s.fragmentShader = F;
  };
  return mat;
}
