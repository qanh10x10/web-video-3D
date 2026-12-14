// Weathered surfaces & lane. One draw for the asphalt, several instanced drain details.
// All maps produced by road-generate.py, in metres; roughness is G, bump height is R.
const roadAsset = (name) => new URL('./road-' + name, import.meta.url).href;

function loadMap(T,name,srgb=false,wrap=true) {
  const tex = new T.TextureLoader().load(roadAsset(name));
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  if (wrap) tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.name = name;
  tex.anisotropy = 4;
  return tex;
}

export function createMaterials(THREE) {
  const T=THREE, bag={};
  for (const [name,color,scale,metalness] of [
    ['mortar',0xd5c9b1,.003,0], ['wood',0x825e47,.006,0],
    ['concrete',0x9e988f,.004,0], ['block',0xa29e93,.022,0],
    ['tile',0x46505d,.041,.04], ['metal',0x8c938f,.002,.39]
  ]) {
    const map = loadMap(T,name+'.webp',true);
    const surface = loadMap(T,name+'-surface.webp');
    bag[name] = new T.MeshStandardMaterial({name:'ameagari-'+name,color,map,roughness:1,
      metalness, roughnessMap:surface,bumpMap:surface,bumpScale:scale});
  }
  return bag;
}

function wetSurface(T, reflection) {
  const diffuse=loadMap(T,'bitumen.webp',true);
  const detail=loadMap(T,'aggregate.webp');
  const damp=loadMap(T,'wetness.webp',false,false);
  diffuse.anisotropy=detail.anisotropy=8;
  const mat = new T.MeshStandardMaterial({
    name:'asphalt • water film and anisotropic reflection',
    color:0x757878, map:diffuse,roughness:1,roughnessMap:detail,
    bumpMap:detail,bumpScale:.0042,metalness:0
  });
  const valid = !!(reflection && reflection.texture && reflection.matrix);
  // An authored 133m moisture/saw-cut field does not repeat with the aggregate tile.
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms,{
      laneWetness:{value:damp},
      mirrorRoad:{value:valid?reflection.texture:detail},
      mirrorRoadMatrix:{value:valid?reflection.matrix:new T.Matrix4()},
      hasLaneMirror:{value:valid&&reflection.enabled!==false ? 1:0}
    });
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 lanePos;
        varying vec2 laneUV;
        varying vec4 laneProject;
        uniform mat4 mirrorRoadMatrix;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        lanePos=(modelMatrix*vec4(transformed,1.)).xyz;
        laneUV=vec2(uv.x,(12.-lanePos.z)/133.);
        laneProject=mirrorRoadMatrix*vec4(lanePos,1.);`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 lanePos;
        varying vec2 laneUV;
        varying vec4 laneProject;
        uniform sampler2D laneWetness;
        uniform sampler2D mirrorRoad;
        uniform float hasLaneMirror;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        vec3 climate=texture2D(laneWetness,laneUV).rgb;
        vec2 stone=texelRoughness.rg-vec2(.49,.54);
        float wet=smoothstep(.19,.92,climate.r);
        float pool=smoothstep(.685,.785,climate.r+stone.y*.15);
        float coast=smoothstep(.465,.98,climate.b);
        float grit=clamp(.81+stone.g,.49,1.);
        roughnessFactor=clamp(mix(.92,.40,wet)+stone.g*.52,.29,1.);
        roughnessFactor=mix(roughnessFactor,.067+stone.r*.07,pool);
        diffuseColor.rgb*=mix(1.05,.50,wet)*(1.+1.60*(climate.g-.64));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.53,.66,.44),coast);`)
      .replace('#include <normal_fragment_maps>',`
        vec3 roadBaseNormal=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,roadBaseNormal,pool*.93+wet*.05));`)
      .replace('#include <opaque_fragment>',`
        if (hasLaneMirror>.5 && laneProject.w>0.) {
          vec2 mUV=laneProject.xy/laneProject.w;
          vec2 uvBounds=min(mUV,1.-mUV);
          float cover=smoothstep(.0001,.031,min(uvBounds.x,uvBounds.y));
          vec3 toEye=normalize(cameraPosition-lanePos);
          float glancing=1.-clamp(toEye.y,.0,1.);
          float fresnel=.037+.963*pow(glancing,5.);
          // Small tangential tilts and a broader vertical lobe stretch lamps on wet aggregate.
          float wobble=mix(.041,.0027,pool);
          vec2 facets=vec2(stone.x,stone.y)+.27*vec2(climate.b-.25,climate.g-.64);
          mUV += wobble*vec2(.63,1.8)*facets;
          float spread=mix(.0165,.0011,pool)*grit;
          vec2 a=vec2(.14,.78)*spread;
          vec2 b=vec2(-.21,1.96)*spread;
          vec3 reflected=texture2D(mirrorRoad,mUV).rgb*.36;
          reflected+=(texture2D(mirrorRoad,mUV+a).rgb+texture2D(mirrorRoad,mUV-a).rgb)*.205;
          reflected+=(texture2D(mirrorRoad,mUV+b).rgb+texture2D(mirrorRoad,mUV-b).rgb)*.115;
          float strength=mix(.022,.385,wet)*(.13+fresnel*1.13)+pool*(.073+.52*fresnel);
          strength*=cover*(1.-.53*coast);
          outgoingLight=mix(outgoingLight,reflected,clamp(strength,0.,.91));
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>'ameagari-road-sheen-v4';
  return mat;
}

function lidMaterial(T) {
  const c=document.createElement('canvas'); c.width=c.height=512;
  const d=c.getContext('2d');d.translate(256,256);
  d.fillStyle='#353b3c';d.fillRect(-256,-256,512,512);
  const stroke=(color,w)=>{d.strokeStyle=color;d.lineWidth=w;d.stroke()};
  const ring=(r,color,w)=>{d.beginPath();d.arc(0,0,r,0,Math.PI*2);stroke(color,w)};
  ring(244,'#141819',18);ring(233,'#858482',7);ring(219,'#222a2c',14);
  ring(211,'#75716c',5);ring(205,'#131a1b',5);
  for(let k=0;k<5;k++){
    const radius=78+27*k, step=2*Math.PI/(24+k*8);
    for(let t=0;t<2*Math.PI-.0001;t+=step){
      d.save();d.rotate(t+(k%2)*step*.5);d.translate(0,-radius);
      d.beginPath(); d.moveTo(-9,0); d.lineTo(0,-10); d.lineTo(9,0);d.lineTo(0,10);d.closePath();
      stroke('#151c1c',4);
      d.beginPath();d.moveTo(-9,0);d.lineTo(0,-10);d.lineTo(9,0);stroke('#89827c',3);
      d.restore();
    }
  }
  ring(64,'#131d20',8);ring(57,'#918b82',4);
  for(let k=0;k<6;k++){
    d.rotate(Math.PI/3); d.beginPath();d.ellipse(0,-29,8,16,0,0,Math.PI*2);stroke('#969088',4);
  }
  ring(9,'#928f81',6);
  for(let k=0;k<2;k++){
    d.rotate(Math.PI);
    d.fillStyle='#282b28';d.fillRect(-23,-222,46,23);
    d.fillStyle='#101513';d.fillRect(-17,-216,34,10);
  }
  const tex=new T.CanvasTexture(c);tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({name:'cast iron • rosette',color:0xa9a49c,map:tex,bumpMap:tex,
    bumpScale:.007,metalness:.38,roughness:.42});
}

export function buildRoad({THREE:T,scene,centerX,materials,reflection}) {
  const parent = new T.Group();parent.name='Road • residential rainwater channels';
  scene.add(parent);
  // All ribbons follow exactly the same centre-line samples. Surface UVs count metres.
  const zNear=12, zFar=-121, steps=532, length=zNear-zFar;
  function ribbon(xL,xR,yL,yR,mat,name,period=2,asphalt=false) {
    const p=[],uv=[],ix=[];
    for(let i=0;i<=steps;i++) {
      const z=zNear-length*i/steps, cx=centerX(z);
      p.push(cx+xL,yL,z,cx+xR,yR,z);
      uv.push(0,(zNear-z)/period,asphalt?1:Math.hypot(xR-xL,yR-yL)/period,(zNear-z)/period);
      if(i<steps) {
        const a=i*2;
        ix.push(a,a+1,a+2,a+1,a+3,a+2);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  const roadway=ribbon(-2.44,2.44,0,0,wetSurface(T,reflection),'wet and drying tarmac',9.76,true);
  reflection?.exclude?.(roadway);
  const channel=new T.MeshStandardMaterial({color:0x252a28,roughness:.74});
  const grey=materials.concrete.clone();grey.color.setHex(0x93908b);
  const base=materials.concrete.clone();base.color.setHex(0x6e706e);
  const steel=materials.metal.clone();steel.color.setHex(0x474e51);
  const slot=new T.MeshStandardMaterial({color:0x15191b,metalness:.08,roughness:.89});
  for(const side of [-1,1]){
    const strip=(x0,x1,y0,y1,m,n)=>side>0?ribbon(x0,x1,y0,y1,m,n):ribbon(-x1,-x0,y1,y0,m,n);
    strip(2.43,2.45,-.003,.015,base,'edge bevel');
    strip(2.45,2.50,.015,.022,grey,'gutter lip');
    strip(2.5,2.505,.022,-.14,base,'inlet interior');
    strip(2.505,2.785,-.14,-.14,channel,'damp trough');
    strip(2.785,2.79,-.14,.025,base,'inlet exterior');
    strip(2.79,2.86,.025,.03,grey,'outer edge');
    strip(2.86,3.25,.03,.03,base,'wall footing');
  }
  const dummy=new T.Object3D(), batches=[];
  function inst(geometry,mat,name) {
    const transforms=[],colors=[];
    batches.push(()=>{
      if(!transforms.length) return;
      const obj=new T.InstancedMesh(geometry,mat,transforms.length);
      obj.name=name;obj.receiveShadow=true;
      transforms.forEach((m,i)=>{obj.setMatrixAt(i,m);obj.setColorAt(i,colors[i])});
      obj.instanceMatrix.needsUpdate = true;
      if(obj.instanceColor)obj.instanceColor.needsUpdate = true;
      obj.computeBoundingSphere();parent.add(obj);
    });
    return (x,y,z,w,h,l,theta=0,tint=1)=>{
      dummy.position.set(x,y,z); dummy.scale.set(w,h,l); dummy.rotation.set(0,theta,0);
      dummy.updateMatrix();transforms.push(dummy.matrix.clone());colors.push(new T.Color().setScalar(tint));
    };
  }
  const box=new T.BoxGeometry(1,1,1),
    lid=inst(box,grey,'precast removable covers'),
    hole=inst(box,slot,'lifting recesses'),
    bar=inst(box,steel,'galvanized grate bars'),
    dark=inst(box,channel,'drain slot rails');
  const count=222, dz=length/count;
  for(const side of [-1,1]) for(let i=0;i<count;i++){
    const z=zNear-(i+.5)*dz, x=centerX(z)+side*2.645;
    const dx=centerX(z+dz/2)-centerX(z-dz/2), theta=Math.atan2(dx,dz), span=Math.hypot(dx,dz);
    const tint=.86+.12*Math.sin(i*4.9+side*8.3)+.06*Math.cos(i*11.63);
    const offset=(place,u,y,v,w,h,l,t=tint)=>place(x+u*Math.cos(theta)+v*Math.sin(theta),y,z-u*Math.sin(theta)+v*Math.cos(theta),w,h,l,theta,t);
    if((i+(side>0?4:1))%11===0){
      for(const u of [-.137,.137])offset(bar,u,.004,0,.018,.039,span-.006);
      for(let k=0;k<12;k++)offset(bar,0,.004,(k-5.5)*span/12,.264,.039,.018);
      offset(dark,0,-.003,0,.017,.041,span-.006);
    } else {
      offset(lid,0,-.002,0,.282,.048,span-.008);
      for(const v of [-.219,.219])offset(hole,0,.0225,v,.086,.0017,.016,.5);
    }
  }
  const lidDisc=new T.CircleGeometry(.30,60);lidDisc.rotateX(-Math.PI/2);
  const metalLid=inst(lidDisc,lidMaterial(T),'storm water • municipal ironwork');
  const lip=inst(new T.CylinderGeometry(.316,.322,.008,48),slot,'manhole rings');
  for(const [z,dx,t] of [[-.55,-.95,.25],[-17.3,.79,1.1],[-36.67,-1.15,.05],
      [-52.5,-.59,1.4],[-76.3,.42,.17],[-105.7,-1.,.68],[9.1,.43,1.2]]) {
    const x=centerX(z)+dx;
    lip(x,.0003,z,1,1,1,t);metalLid(x,.005,z,1,1,1,t);
  }
  // Faded thermoplastic paint, conformed to the same lane curve rather than a flat billboard.
  const stopMat=new T.MeshStandardMaterial({
    name:'止まれ • cracked paint', map:loadMap(T,'marking.webp',true,false),
    color:0xcacac8,roughness:.77,transparent:true,opacity:.83,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1.8,polygonOffsetUnits:-2
  });
  const marking=new T.PlaneGeometry(2.17,4.62,1,24);
  const verts=marking.getAttribute('position');
  for(let i=0;i<verts.count;i++){
    const z=-12.84-verts.getY(i);
    verts.setXYZ(i,centerX(z)-.93+verts.getX(i),.001,z);
  }
  marking.computeVertexNormals();marking.computeBoundingSphere();
  const stop=new T.Mesh(marking,stopMat);stop.name='stop marking • east bend';
  stop.receiveShadow=true;parent.add(stop);reflection?.exclude?.(stop);
  batches.forEach(build=>build());
  return parent;
}
