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
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe6dfcb, roughness: 0.8 });
  const kerbMat = new THREE.MeshStandardMaterial({ color: 0xbda88a, roughness: 0.9 });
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
    const items = [mesh];
    function strip(a, b, material, yOffset = 0.08) {
      const ps = new Float32Array((count + 1) * 6);
      for (let n=0;n<=count;n++) {
        const z=z0-n*STEP,p=profile(z),nx=Math.cos(p.heading),nz=Math.sin(p.heading);
        for(let s=0;s<2;s++){const d=s?b:a,k=(n*2+s)*3;ps[k]=p.x+nx*d;ps[k+1]=p.y+yOffset;ps[k+2]=z+nz*d;}
      }
      const ix=[]; for(let n=0;n<count;n++){const a=n*2,b=a+1,c=a+2,d=a+3;ix.push(a,c,b,b,c,d);}
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(ps,3));geo.setIndex(ix);geo.computeVertexNormals();
      const m=new THREE.Mesh(geo,material);m.material.side=THREE.DoubleSide;root.add(m);items.push(m);
    }
    // Terrain spans well beyond the rails, with its inner edge tucked beneath the road.
    strip(-55,-WIDTH/2-1,grassMat,-0.04); strip(WIDTH/2+1,55,grassMat,-0.04);
    strip(-WIDTH/2-0.12,-WIDTH/2+0.12,edgeMat,0.12); strip(WIDTH/2-0.12,WIDTH/2+0.12,edgeMat,0.12);
    strip(-WIDTH/2-0.9,-WIDTH/2-0.25,kerbMat,0.16); strip(WIDTH/2+0.25,WIDTH/2+0.9,kerbMat,0.16);
    // Dashed lane dividers, sampled on the same analytic curve as the road.
    for(const lane of [-WIDTH/6,WIDTH/6]) for(let n=0;n<count;n+=2){
      const pts=[]; for(let q=0;q<=2;q++){const z=z0-(n+q)*STEP/2,p=profile(z),nx=Math.cos(p.heading),nz=Math.sin(p.heading);pts.push(new THREE.Vector3(p.x+nx*lane,p.y+0.13,z+nz*lane));}
      const geo=new THREE.BufferGeometry().setFromPoints(pts); const line=new THREE.Mesh(new THREE.BoxGeometry(0.11,0.025,STEP),white);
      line.position.copy(pts[1]); line.rotation.y=profile(z0-(n+1)*STEP).heading; root.add(line); items.push(line); geo.dispose();
    }
    segments.set(i,items);
  }
  return { update(carZ) { const center = Math.floor(-carZ / SEGMENT); const lo=Math.floor((-carZ-AHEAD)/SEGMENT), hi=Math.floor((-carZ+BEHIND)/SEGMENT); for(let i=lo;i<=hi;i++) if(!segments.has(i)) build(i); for(const [i,items] of segments) if(i<lo-1||i>hi+1){for(const item of items){root.remove(item);item.geometry.dispose();}segments.delete(i);} }, getInfo(z) { const p=profile(z); return {x:p.x,y:p.y,heading:p.heading,width:WIDTH}; }, laneCount:3,laneWidth:4.5 };
}
