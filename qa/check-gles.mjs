/* Deterministic offline graphics integration test; needs @drawcall/webgl and @napi-rs/canvas. */
import * as Three from '../dist/vendor/three.module.min.js';
import {setupRendering} from '../dist/rendering.js';
import {createMaterials,buildRoad} from '../dist/road.js';
import {buildArchitecture} from '../dist/architecture.js';
import {buildProps} from '../dist/props.js';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
const require=createRequire(process.env.QA_NPM_ROOT||new URL('./package.json',import.meta.url));
const {createCanvas,installGlobals}=await import(require.resolve('@drawcall/webgl'));
const Cpu=require('@napi-rs/canvas');
installGlobals();
globalThis.document={createElement(){return Cpu.createCanvas(256,256)}};
const tasks=[];
function imageData(canvas){
 const w=canvas.width,h=canvas.height, rgba=canvas.getContext('2d').getImageData(0,0,w,h).data;
 // WebGL flipY is forbidden for typed arrays. Flip here to match browser image upload.
 const pixels=new Uint8Array(rgba.length);for(let y=0;y<h;y++)pixels.set(rgba.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
 return {data:pixels,width:w,height:h};
}
const T={...Three,TextureLoader:class{
 load(path){
  const t=new Three.DataTexture(new Uint8Array([127,127,127,255]),1,1);
  t.generateMipmaps=true;t.minFilter=Three.LinearMipmapLinearFilter;t.magFilter=Three.LinearFilter;
  tasks.push((async()=>{
   const im=await Cpu.loadImage(fileURLToPath(path)), s=Cpu.createCanvas(im.width,im.height);
   s.getContext('2d').drawImage(im,0,0);
   t.image=imageData(s);t.needsUpdate=true;
  })());
  return t;
 }
},CanvasTexture:class extends Three.DataTexture{
 constructor(canvas){
  const a=imageData(canvas);super(a.data,a.width,a.height);
  this.minFilter=Three.LinearMipmapLinearFilter;this.magFilter=Three.LinearFilter;this.generateMipmaps=true;this.needsUpdate=true;
 }
}};
const w=Number(process.env.QA_WIDTH)||940,h=Math.round(w*9/16);
const canvas=createCanvas(w,h);canvas.style??={};
const renderer=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});
const gl=renderer.getContext();
for(const key of ["drawingBufferColorSpace","unpackColorSpace"]) Object.defineProperty(gl,key,{value:"srgb",writable:true,configurable:true});
console.log('GL',gl.getParameter(gl.VERSION),gl.getParameter(gl.RENDERER));
renderer.setSize(w,h,false);
const scene=new T.Scene(), camera=new T.PerspectiveCamera(61,w/h,.07,215);
const engine=setupRendering({THREE:T,renderer,scene,camera});
const centerX=z=>{const t=-z;return .020*t+2.6*Math.sin(.055*t)+1.05*Math.sin(.089*t+.32)-.33};
const materials=createMaterials(T),colliders=[],bounceLights=[];
const world={THREE:T,scene,centerX,materials,colliders,bounceLights};
buildRoad({...world,reflection:engine.reflection});buildArchitecture(world);buildProps(world);
for(const l of bounceLights)engine.addBounce(new T.Vector3(l.x,l.y,l.z),l.color,l.intensity,l.radius);
await Promise.all(tasks);
engine.setQuality(process.env.QA_QUALITY||'medium');
const stops=[
 ['front',3.5,-.34,-29,.03,1.87],
 ['bend',-47,.52,-72,.59,1.67],
 ['end',-82,-.95,-100,.45,1.42]
];
const out=new URL('./frames/',import.meta.url);mkdirSync(out,{recursive:true});
for(const style of ['ps2','cinema']){
 engine.setStyle(style);
 for(const [name,z,x,tz,tx,ty] of stops){
  camera.position.set(centerX(z)+x,1.65,z);camera.lookAt(centerX(tz)+tx,ty,tz);
  let buf;
  for(let k=0;k<4;k++){engine.render(k*.21,.14);buf=canvas.readPixels();}
  const s=Cpu.createCanvas(w,h), ctx=s.getContext('2d'), im=ctx.createImageData(w,h);im.data.set(buf);ctx.putImageData(im,0,0);
  writeFileSync(new URL(style+'-'+name+'.jpg',out),s.toBuffer('image/jpeg'));
  const pixels=buf.filter((v,i)=>i%4!==3), mx=pixels.reduce((a,b)=>Math.max(a,b),0), avg=pixels.reduce((a,b)=>a+b,0)/pixels.length;
  console.log(style,name,avg.toFixed(1),mx,JSON.stringify(engine.stats));
  if(mx<30||avg<3)throw new Error('Blank render');
 }
}
renderer.dispose();canvas.destroy();
