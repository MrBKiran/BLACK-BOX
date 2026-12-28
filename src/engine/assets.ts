import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * Every binary goes through here. The hosted build fetches files from ./assets;
 * the double-click build carries the same files as base64 inside the page,
 * because browsers refuse to fetch neighbours of a file:// page.
 */
declare global { interface Window { __BB?: Record<string, string>; /** which script carries which asset, when they are packed in parts */ __BBP?: Record<string, string> } }
const parts = new Map<string, Promise<void>>();
const part = (src: string) => { let p = parts.get(src); if (!p) { p = new Promise<void>((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = () => ok(); e.onerror = () => no(new Error(`Could not load ${src}`)); document.head.append(e); }); parts.set(src, p); } return p; };

const listeners = new Set<(done: number, total: number) => void>();
let done = 0, total = 0;
export const onProgress = (f: (d: number, t: number) => void) => { listeners.add(f); f(done, total); return () => { listeners.delete(f); }; };
const tick = () => listeners.forEach((f) => f(done, total));

/** quiet: loaded behind the picture, so it does not count towards the loading bar */
export async function bytes(name: string, quiet = false): Promise<ArrayBuffer> {
  if (!quiet) { total++; tick(); }
  let buf: ArrayBuffer;
  if (window.__BBP?.[name]) await part(window.__BBP[name]);
  const inline = window.__BB?.[name];
  if (inline) {
    const s = atob(inline), a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    buf = a.buffer; delete window.__BB![name];
  } else {
    const r = await fetch(`./assets/${name}`);
    if (!r.ok) throw new Error(`Could not load ${name} (${r.status})`);
    buf = await r.arrayBuffer();
  }
  if (!quiet) { done++; tick(); }
  return buf;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder as any);
export const glb = async (name: string): Promise<GLTF> => loader.parseAsync(await bytes(name), '');

export interface TexOpts { srgb?: boolean; repeat?: boolean; aniso?: number; flipY?: boolean; mip?: boolean }
export async function texture(name: string, o: TexOpts = {}): Promise<THREE.Texture> {
  const blob = new Blob([await bytes(name)], { type: name.endsWith('.webp') ? 'image/webp' : name.endsWith('.png') ? 'image/png' : 'image/jpeg' });
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: o.flipY ? 'flipY' : 'none' });
  const t = new THREE.Texture(bmp as any);
  t.flipY = false; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = o.aniso ?? 4;
  if (o.mip === false) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  t.needsUpdate = true;
  return t;
}
