import * as THREE from "three";

const WIDTH = 14;
const SEGMENT = 20;
const AHEAD = 1800;
const BEHIND = 100;
const STEP = 5;

// Smooth periodic blend keeps the analytic road profile continuous at segment boundaries.
function smooth(a, b, t) { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); }
function profile(z) {
  const t = -z;
  const x = 42 * Math.sin(t / 310) + 18 * Math.sin(t / 113 + 0.7);
  const dx = (42 / 310) * Math.cos(t / 310) + (18 / 113) * Math.cos(t / 113 + 0.7);
  const y = 3.2 * Math.sin(t / 210) + 1.25 * Math.sin(t / 83 + 0.4);
  const dy = (3.2 / 210) * Math.cos(t / 210) + (1.25 / 83) * Math.cos(t / 83 + 0.4);
  return { x, y, heading: Math.atan2(-dx, 1), grade: dy };
}
function makeCanvasTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const ctx = c.getContext("2d"); ctx.fillStyle = "#35363a"; ctx.fillRect(0, 0, 256, 256);
  let seed = 42; const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 2400; i++) { const v = 45 + rand() * 35; ctx.fillStyle = `rgba(${v|0},${v|0},${(v+2)|0},${0.08+rand()*0.16})`; ctx.fillRect(rand()*256, rand()*256, 1+rand()*2, 1+rand()*2); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 10); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
export function createRoad(scene) {
  const root = new THREE.Group(); scene.add(root);
  const asphalt = new THREE.MeshStandardMaterial({ map: makeCanvasTexture(), roughness: 0.94 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe6e0cc, roughness: 0.8 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x766b59, roughness: 0.85 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x354b37, roughness: 1 });
  const segments = new Map();
  function build(i) {
    const z0 = -i * SEGMENT, z1 = z0 - SEGMENT;
    const count = SEGMENT / STEP, verts = (count + 1) * 2;
    const positions = new Float32Array(verts * 3), uvs = new Float32Array(verts * 2), indices = [];
    for (let n = 0; n <= count; n++) {
      const z = z0 - n * STEP, p = profile(z), nx = Math.cos(p.heading), nz = Math.sin(p.heading);
      for (let side = 0; side < 2; side++) { const d = (side ? 1 : -1) * WIDTH / 2, k = (n * 2 + side); positions[k*3]=p.x+nx*d; positions[k*3+1]=p.y; positions[k*3+2]=z+nz*d; uvs[k*2]=side; uvs[k*2+1]=n/count; }
    }
    for(let n=0;n<count;n++){const a=n*2,b=a+1,c=a+2,d=a+3; indices.push(a,c,b,b,c,d);}
    const g = new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(positions,3)); g.setAttribute("uv",new THREE.BufferAttribute(uvs,2)); g.setIndex(indices); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, asphalt); mesh.material.side=THREE.DoubleSide; root.add(mesh);
    segments.set(i,[mesh]);
  }
  return { update(carZ) { const center = Math.floor(-carZ / SEGMENT); const lo=Math.floor((-carZ-AHEAD)/SEGMENT), hi=Math.floor((-carZ+BEHIND)/SEGMENT); for(let i=lo;i<=hi;i++) if(!segments.has(i)) build(i); for(const [i,items] of segments) if(i<lo-1||i>hi+1){root.remove(items[0]);items[0].geometry.dispose();segments.delete(i);} }, getInfo(z) { const p=profile(z); return {x:p.x,y:p.y,heading:p.heading,width:WIDTH}; }, laneCount:3,laneWidth:4.5 };
}
