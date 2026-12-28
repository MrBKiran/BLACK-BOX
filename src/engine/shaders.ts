import * as THREE from 'three';

/** Shared constants for the baked light (see pipeline/enc.py): stored as log2(1 + K v) / L. */
export const LM_K = 40, LM_L = Math.log2(1 + 16 * LM_K);
export const SUN = new THREE.Vector3(0.86, -0.36, -0.07).normalize();
export const ROOM = { x0: -9.6, x1: 9.6, z0: -7.2, z1: 9.6, h: 6.4 };

/** Uniforms every material and pass shares. */
export const G = {
  contact: { value: null as THREE.Texture | null },
  refl: { value: null as THREE.Texture | null },
  reflOn: { value: 0 },
  reflM: { value: new THREE.Matrix4() },
  police: { value: 0 },
  box117: { value: 0 },
  /** in close-ups, loose things nearer than this step out of the way */
  cut: { value: 0 },
  /** seen through someone's eyes, their own sleeve does not fill the picture */
  own: { value: 0 },
  /** the soft light that a close-up brings with it, and where it comes from (in view space) */
  fill: { value: new THREE.Vector3() },
  fillDir: { value: new THREE.Vector3(-0.5, 0.55, 0.67).normalize() },
};

const DECODE = /* glsl */`
vec3 bbDecode(vec3 s){ return (exp2(s*${LM_L.toFixed(6)})-1.)/${LM_K.toFixed(1)}; }
`;
export const WINDOWS = /* glsl */`
// Sunlight arrives through three arched windows in the west wall. Tracing a point back
// along the sun to that wall tells us, exactly, whether it is lit.
float bbWindow(vec3 p, float soft){
  float k=(p.x+9.85)/${SUN.x.toFixed(6)}; if(k<0.) return 0.;
  vec2 q=vec2(p.z-(${SUN.z.toFixed(6)})*k, p.y-(${SUN.y.toFixed(6)})*k);
  float m=0.;
  for(int i=0;i<3;i++){
    float cz=-.6+3.6*float(i); vec2 u=vec2(q.x-cz,q.y);
    float side=smoothstep(1.02+soft,1.02-soft,abs(u.x));
    float d=length(vec2(u.x,max(u.y-4.45,0.))); float top=smoothstep(1.02+soft,1.02-soft,d);
    float bot=smoothstep(1.02-soft,1.02+soft,u.y);
    float bars=1.; bars*=smoothstep(.0,.03+soft,abs(u.x)); bars*=smoothstep(.0,.03+soft,abs(abs(u.x)-.525));
    bars*=smoothstep(.0,.03+soft,abs(u.y-1.9)); bars*=smoothstep(.0,.03+soft,abs(u.y-2.8)); bars*=smoothstep(.0,.03+soft,abs(u.y-3.7)); bars*=smoothstep(.0,.03+soft,abs(u.y-4.45));
    m+=side*top*bot*bars;
  }
  return m;
}
`;

const WP = 'vec3 bbWP = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz;';

/** Reflections were captured at one spot in the hall. Correct them for where the surface really is. */
let patched = false;
export function patchChunks() {
  if (patched) return; patched = true; skim();
  const C = THREE.ShaderChunk as any;
  C.envmap_physical_pars_fragment = `
  vec3 bbBox( vec3 dir, vec3 wp ){
    vec3 mn=vec3(-9.7,-.02,-7.3), mx=vec3(9.7,6.45,9.7), c=vec3(.2,1.75,2.);
    if(wp.z<-7.35) return dir;
    vec3 p=clamp(wp,mn+.05,mx-.05); vec3 inv=1./(dir+vec3(1e-5)); vec3 m=max((mx-p)*inv,(mn-p)*inv);
    return normalize(p+dir*min(min(m.x,m.y),m.z)-c);
  }
  ` + C.envmap_physical_pars_fragment.replace(
    'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
    `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix ); { ${WP} reflectVec = bbBox( reflectVec, bbWP ); }`);
}

/** Give a material the baked light. `floor` also gets the live mirror image and contact shading under people. */
/** Sunlight skims some walls almost edge-on, where shadow maps break up. Let it fade out there. */
const skim = () => { const C = THREE.ShaderChunk as any; if (C.lights_fragment_begin.includes('bbSkim')) return; C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); float bbSkim = smoothstep( .05, .16, dot( nonPerturbedNormal, directLight.direction ) ); { vec3 q = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz; bbSkim *= step( q.y, 5.62 - ( q.x + 9.85 ) * ${(-SUN.y / SUN.x).toFixed(5)} ); } directLight.color *= bbSkim;`); };

export function bakedLight(mat: THREE.MeshStandardMaterial, lm: THREE.Texture, opt: { floor?: boolean; cut?: boolean } = {}) {
  lm.channel = 1; mat.lightMap = lm; mat.lightMapIntensity = 1;
  mat.customProgramCacheKey = () => `baked-${opt.floor ? 'f' : ''}${opt.cut ? 'c' : ''}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uContact: G.contact, uRefl: G.refl, uReflOn: G.reflOn, uReflM: G.reflM, uBox117: G.box117 });
    s.fragmentShader = s.fragmentShader
      .replace('#include <lightmap_pars_fragment>', `#include <lightmap_pars_fragment>
        uniform sampler2D uContact, uRefl; uniform float uReflOn, uBox117; uniform mat4 uReflM; ${DECODE}`)
      .replace('#include <map_fragment>', `${opt.cut ? `{ ${WP} if(bbWP.z<-10.6 && bbWP.x>6.2 && bbWP.x<6.8 && bbWP.y>1.27 && bbWP.y<1.59) discard; }` : ''}
        #include <map_fragment>`)
      .replace('#include <lights_fragment_maps>', `
        ${WP}
        vec3 lmv = bbDecode( texture2D( lightMap, vLightMapUv ).rgb );
        float occ = 1.;
        ${opt.floor ? `if( bbWP.y>-.05 ){ vec2 c=texture2D(uContact, vec2((bbWP.x+10.)/20.,(bbWP.z+8.)/18.)).rg; occ=(1.-.80*c.r)*(1.-.52*c.g); }` : ''}
        irradiance += lmv * PI * .74 * occ;
        vec3 iblR = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
        float so = clamp( dot( lmv, vec3(.3,.5,.2) ) * 2.6, .05, 1.25 );
        ${opt.floor ? `if( uReflOn>.5 ){
          vec4 rp = uReflM * vec4( bbWP, 1. ); vec2 ru = rp.xy/rp.w;
          float lod = clamp( material.roughness*13., .0, 5. ); vec3 acc=vec3(0.); float w=0.;
          float a0 = 6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
          for(int i=0;i<6;i++){ float a=a0+float(i)*2.4; float r=sqrt((float(i)+.5)/6.)*material.roughness*.055; acc+=textureLod(uRefl,ru+vec2(cos(a),sin(a)*1.6)*r,lod).rgb; w+=1.; }
          iblR = acc/w; so = 1.;
        }` : ''}
        radiance += iblR * so * mix( .55, 1., occ );
      `);
  };
}

export const FULL_VS = /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export { DECODE };
