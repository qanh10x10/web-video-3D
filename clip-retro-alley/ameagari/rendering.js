/*
 * Ameagari | Linear HDR lighting & lens pipeline.
 * No photo skybox. render-cumulus.png contains integrated scattering data
 * from the three-dimensional volume built in render-clouds.cpp.
 */
const skyVertex = /* glsl */ `
  varying vec3 vRay;
  void main() {
    vRay = position;
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
    gl_Position = p.xyww;
  }`;
const skyFragment = /* glsl */ `
  varying vec3 vRay;
  uniform sampler2D cloudVolume;
  uniform float uTime;
  float h12(vec2 p) {
    vec3 p3=fract(vec3(p.xyx)*.1031);
    p3 += dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float nv(vec2 p) {
    vec2 f=fract(p); f=f*f*(3.-2.*f); vec2 i=floor(p);
    return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),
               mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);
  }
  void main() {
    vec3 v=normalize(vRay);
    float h=max(v.y,0.0);
    vec3 sun=normalize(vec3(.135,.103,-1.));
    float facing=pow(clamp(dot(normalize(v.xz+vec2(.000001)),normalize(sun.xz))*.5+.5,0.,1.),4.);
    float ds=length(v-sun);
    vec3 peach=mix(vec3(.42,.238,.344),vec3(2.57,.747,.137),facing);
    vec3 lilac=mix(vec3(.105,.143,.351),vec3(.617,.152,.227),facing);
    vec3 dusk=mix(vec3(.029,.076,.202),vec3(.051,.098,.264),facing);
    vec3 sky=mix(peach,lilac,smoothstep(.002,.217,h));
    sky=mix(sky,dusk,smoothstep(.116,.415,h));
    sky=mix(sky,vec3(.011,.021,.081),smoothstep(.365,.96,h));
    sky+=vec3(2.2,.625,.062)*exp(-ds*11.5)+vec3(5.,3.26,1.47)*(1.-smoothstep(.016,.026,ds));
    // A thin upper sheet of wind-stretched cirrus.
    vec2 uv=v.xz/(.21+h)*vec2(1.4,8.5)+vec2(.00092*uTime,0.);
    float filaments=.43*nv(uv)+.26*nv(uv*2.11)+.17*nv(uv*4.4)+.14*nv(uv*9.9);
    sky+=vec3(.18,.078,.106)*smoothstep(.58,.8,filaments)*smoothstep(.16,.49,h)*(.28+.72*facing);
    // Render the transported optical depth, sun scatter and sky scatter separately.
    vec3 r=normalize(v+cameraPosition*.00021+vec3(-uTime*.000046,0.,0.));
    vec2 p=vec2(atan(r.x,-r.z)*.159154943+.464,(asin(clamp(r.y,-1.,1.))+.025)/.93);
    vec3 scatter=texture2D(cloudVolume,p).rgb;
    float coverage=scatter.r*smoothstep(-.03,.008,v.y);
    float light=clamp(scatter.g/max(.01,scatter.r),0.,1.);
    float fill=clamp(scatter.b/max(.01,scatter.r),0.,1.);
    vec3 shadow=mix(vec3(.042,.052,.142),vec3(.096,.035,.121),facing);
    vec3 cloud=shadow+fill*vec3(.074,.067,.108);
    float solar=pow(max(0.,light-.145)*1.175,1.84);
    cloud+=mix(vec3(.368,.134,.19),vec3(2.74,.572,.098),facing)*solar;
    cloud+=vec3(1.54,.342,.033)*exp(-ds*9.9)*(.122+light);
    cloud+=vec3(1.65,.395,.045)*exp(-h*11.5)*(.24+.76*facing);
    vec3 c=mix(sky,cloud,coverage);
    c+=vec3(.904,.229,.043)*exp(-ds*9.4);
    // Behind the block: distant, layered hills and a softly veiled horizon.
    float az=atan(v.x,-v.z);
    float hills=.008+.03*nv(vec2(az*14.,22.))+.018*nv(vec2(az*47.,4.3));
    c=mix(vec3(.066,.063,.118),c,smoothstep(hills-.002,hills+.001,v.y));
    gl_FragColor=vec4(c,1.);
  }`;

const passVertex = /* glsl */ `
  varying vec2 st;
  void main() { st=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const exposureFrag = /* glsl */ `
  uniform sampler2D frameTex, lastExposure;
  uniform float dt, firstFrame;
  void main(){
    float acc=.0;
    for(int j=0;j<8;j++){
      for(int i=0;i<12;i++){
        vec2 u=(vec2(float(i),float(j))+.5)/vec2(12.,8.);
        u.y=.06+.83*u.y;
        vec3 c=texture2D(frameTex,u).rgb;
        acc+=log2(clamp(dot(c,vec3(.2126,.7152,.0722)),.018,1.74));
      }
    }
    float avg=exp2(acc/96.);
    float target=clamp(.885*pow(.137/max(.018,avg),.52),.64,1.61);
    float prev=texture2D(lastExposure,vec2(.5)).r*2.;
    float k=max(firstFrame,1.-exp(-max(.0001,dt)*(target<prev?2.35:1.21)));
    gl_FragColor=vec4(.5*mix(prev,target,k),0.,0.,1.);
  }`;
const glowFrag = /* glsl */ `
  uniform sampler2D src;
  uniform vec2 axis;
  uniform float isolate;
  varying vec2 st;
  vec3 getTap(vec2 u){
    vec3 c=texture2D(src,u).rgb;
    float high=max(c.r,max(c.g,c.b));
    float a=smoothstep(.69,2.80,high);
    return mix(c,min(c,vec3(5.))*a,isolate);
  }
  void main(){
    vec3 b=.227027*getTap(st);
    b+=.316216*(getTap(st-1.384615*axis)+getTap(st+1.384615*axis));
    b+=.0702703*(getTap(st-3.230769*axis)+getTap(st+3.230769*axis));
    gl_FragColor=vec4(b,1.);
  }`;
const lensFragment = /* glsl */ `
  uniform sampler2D src, glow, zMap, meter;
  uniform vec2 size, limits;
  uniform float retro, t, useAO;
  varying vec2 st;
  float hash(vec2 p) {vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float depth(vec2 p){
    return limits.x*limits.y/(limits.y-texture2D(zMap,p).r*(limits.y-limits.x));
  }
  // Paired depth taps cancel most planar slope; steps bring out contact shadows.
  float occlusion(vec2 p,float z){
    float a=0.;
    vec2 radius=vec2(size.y/size.x,1.)*clamp(.096/z,.0022,.032);
    for(int i=0;i<3;i++){
      float f=float(i)*1.0472+.18; vec2 q=radius*vec2(cos(f),sin(f));
      float d1=z-depth(p+q),d2=z-depth(p-q);
      float da=max(d1,d2),db=min(d1,d2);
      a+=smoothstep(.006,.08,da)*(1.-smoothstep(.18,.62,da))*smoothstep(-.10,.01,db);
    }
    return 1.-.125*a;
  }
  vec3 rolloff(vec3 x){
    // Gentle shadow toe and a channel-preserving highlight shoulder.
    vec3 y=max(vec3(0.),x-.002);
    vec3 c=y*(1.84*y+.27)/(y*(1.82*y+.91)+.218);
    return clamp(c,0.,1.);
  }
  void main(){
    vec2 q=st-.5;
    float r=dot(q,q);
    vec2 p=.5+q*(.981+.058*r);
    if(retro>.5)p=(floor(p*size)+.5)/size;
    float expFactor=texture2D(meter,vec2(.5)).r*2.;
    vec3 c=texture2D(src,p).rgb;
    vec2 fringe=1.65*q*r/size;
    if(retro<.5){
      c.r=texture2D(src,p+fringe).r;
      c.b=texture2D(src,p-fringe).b;
    }
    if(useAO>.5){float z=depth(p); if(z<27.)c*=occlusion(p,z);}
    c+=texture2D(glow,p).rgb*mix(.158,.178,retro);
    c*=expFactor*(1.-.68*r);
    c=rolloff(c);
    float y=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(y),c,1.066);
    c+=vec3(.003,.006,.012)*(1.-smoothstep(.0,.19,y));
    c=clamp(c,0.,1.);
    c=mix(1.055*pow(c,vec3(.41666667))-.055,12.92*c,lessThanEqual(c,vec3(.0031308)));
    float grain=hash(floor(p*size)+fract(t*vec2(27.31,43.18))*221.);
    if(retro>.5) {
      // RGB555-like quantisation with a small, stable ordered dither. This is
      // not merely a tint: scene and planar reflection resolution also change.
      vec2 cell=mod(floor(p*size),4.);
      float bayer=mod(cell.x,2.)*8.+mod(cell.y,2.)*4.;
      bayer=mod(bayer+floor(cell.x*.5)*2.+floor(cell.y*.5),16.);
      c=floor(clamp(c*vec3(1.023,.995,.97)+vec3(.014,.003,.018),0.,1.)*31.+.144+.73*bayer/16.)/31.;
      c*=.994+.006*cos(p.y*size.y*3.14159265);
    }
    c+=(grain-.5)*mix(.027,.017,retro);
    gl_FragColor=vec4(c,1.);
  }`;

// A static, low-order diffuse transport volume. At each probe, integrate
// the practical luminaires and the nearest illuminated road and facade patches.
// The street here has a shallow horizontal bend and no changes in elevation.
export function setupRendering({THREE:T,renderer,scene,camera}) {
  const gl=renderer.getContext();
  const half=!!gl.getExtension('EXT_color_buffer_float');
  const hdrType=half?T.HalfFloatType:T.UnsignedByteType;
  // Support for floating-point multisampled renderbuffers is optional on mobile.
  // Framebuffer coverage sampling preserves thin wires and the silhouettes of leaves.
  let supportedSamples=0;
  if(half&&gl.getInternalformatParameter){
    try{
      const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
      supportedSamples=counts?.length?Math.max(...counts):0;
    }catch{ supportedSamples=0; }
  }
  const target=(name,depth=true,type=hdrType)=> {
    const t=new T.WebGLRenderTarget(4,4,{type,depthBuffer:depth,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
    t.texture.name=name;t.texture.colorSpace=T.NoColorSpace;return t;
  };
  const frame=target('Street · linear scene'),mirror=target('Street · mirror');
  frame.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
  frame.depthTexture.minFilter=frame.depthTexture.magFilter=T.NearestFilter;
  const blooms=[target('Bloom · X',false),target('Bloom · Y',false)];
  const meter=[0,1].map(i=>{let x=target('Adaptation '+i,false,T.UnsignedByteType);x.setSize(1,1);return x;});
  renderer.toneMapping=T.NoToneMapping;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.autoClear=true;
  const soft=(()=>{try{let e=gl.getExtension('WEBGL_debug_renderer_info');return /swiftshader|llvmpipe|softpipe/i.test(e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'')}catch{return false}})();
  const baseFog=new T.Color(0x77758a);
  scene.fog=new T.FogExp2(baseFog,.01255);
  const skyTime={value:0};
  const cloudTex=new T.TextureLoader().load(new URL('./render-cumulus.png',import.meta.url).href);
  cloudTex.colorSpace=T.NoColorSpace;cloudTex.wrapS=T.RepeatWrapping;
  const sky=new T.Mesh(new T.SphereGeometry(1,40,22),new T.ShaderMaterial({
    name:'Ameagari · optical cloud dome',
    side:T.BackSide,depthWrite:false,fog:false,toneMapped:false,depthTest:true,
    uniforms:{cloudVolume:{value:cloudTex},uTime:skyTime},vertexShader:skyVertex,fragmentShader:skyFragment
  }));
  sky.name='Clouds · integrated direct / ambient scatter';
  sky.renderOrder=990;sky.frustumCulled=false;scene.add(sky);
  const key=new T.DirectionalLight(0xffb780,1.58);
  key.name='Last sunlight';key.target.position.set(0,0,-18);key.position.copy(key.target.position).add(new T.Vector3(15,20,-38));
  const hemi=new T.HemisphereLight(0xa6c6ff,0x78697a,1.42);hemi.name='Skylight · upper and lower hemisphere';
  scene.add(hemi,key,key.target);
  const sh=key.shadow;
  Object.assign(sh.camera,{near:.5,far:105,left:-23,right:23,bottom:-18,top:18});sh.camera.updateProjectionMatrix();
  sh.mapSize.set(1536,1536);sh.bias=-.00032;sh.normalBias=.035;sh.radius=1.55;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const lastShadow=new T.Vector3(1e4,1e4,1e4);
  const practicals=[];
  let dirty=true,attached=false,quality=soft?'low':'medium',style='cinema',first=true,mirrorPending=true,frameId=0,elapsed=0;
  const angular=new T.Vector3(15,20,-38);
  const NX=49,NY=22,NZ=214;
  const field=new Uint8Array(NX*NY*NZ*4);
  const volume=new T.Data3DTexture(field,NX,NY,NZ);
  volume.format=T.RGBAFormat;volume.type=T.UnsignedByteType;volume.minFilter=volume.magFilter=T.LinearFilter;
  volume.unpackAlignment=1;volume.needsUpdate=true;
  const saturation=x=>Math.max(0,Math.min(1,x));
  const center=z=>.020*(-z)+2.6*Math.sin(-.055*z)+1.05*Math.sin(-.089*z+.32)-.33;
  function addBounce(position,color=0xffaf65,intensity=1.3,range=4) {
    if(!position||![position.x,position.y,position.z].every(Number.isFinite))return;
    const c=new T.Color(color);
    practicals.push({x:position.x,y:position.y,z:position.z,r:Math.max(.8,range),c:[c.r,c.g,c.b],power:Math.max(0,Math.min(16,intensity))});
    dirty=true;
  }
  function bake() {
    // Lamps / entrances are irradiance sources; albedo and distance modulate
    // the first diffuse bounce from road and facade proxies, not a uniform fill.
    const emitters=practicals.slice();
    function bounceFrom(p,x,y,z,albedo,range) {
      const r2=(p.x-x)**2+(p.y-y)**2+(p.z-z)**2;
      const incident=p.power/(1+.30*r2)*saturation(1-Math.sqrt(r2)/p.r);
      if(incident<.025)return;
      emitters.push({x,y,z,r:range,c:albedo.map((a,i)=>a*p.c[i]),power:incident*.68});
    }
    for(const p of practicals){
      bounceFrom(p,p.x,.14,p.z,[.22,.212,.247],4.1);
      const side=p.x>center(p.z)?1:-1;
      bounceFrom(p,center(p.z)+side*3.16,Math.max(.7,p.y*.67),p.z,[.53,.44,.35],5.4);
      bounceFrom(p,center(p.z)-side*3.16,1.4,p.z,[.57,.47,.40],5.4);
    }
    let k=0;
    for(let iz=0;iz<NZ;iz++){
      const z=iz*.75-141.,mid=center(z);
      const local=emitters.filter(p=>Math.abs(p.z-z)<p.r);
      for(let iy=0;iy<NY;iy++){
        const y=iy*.55-.15;
        for(let ix=0;ix<NX;ix++,k+=4){
          const x=ix*.55-12.4;
          const wall=saturation(1-Math.abs(Math.abs(x-mid)-3.21)/2.55);
          const under=saturation(1-y/4.7);
          const lift=.065+.135*wall*under;
          let R=lift*.72,G=lift*.66,B=lift*.89;
          for(let j=0;j<local.length;j++){
            const p=local[j],d2=(p.x-x)**2+(p.y-y)**2+(p.z-z)**2;
            if(d2>=p.r*p.r)continue;
            const a=1-d2/(p.r*p.r);
            const E=p.power*a*a/(1+.53*d2);
            R+=p.c[0]*E;G+=p.c[1]*E;B+=p.c[2]*E;
          }
          field[k]=Math.min(255,Math.round(Math.sqrt(R)*90));
          field[k+1]=Math.min(255,Math.round(Math.sqrt(G)*90));
          field[k+2]=Math.min(255,Math.round(Math.sqrt(B)*90));
          field[k+3]=Math.round((1-.18*wall*under)*255);
        }
      }
    }
    volume.needsUpdate=true;dirty=false;
  }
  const patched=new WeakSet();
  function patchScene(){
    scene.traverse(o=>{
      if(!o.isMesh||o===sky)return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(!m||!(m.isMeshStandardMaterial||m.isMeshPhongMaterial||m.isMeshLambertMaterial)||patched.has(m))continue;
        patched.add(m);
        const callback=m.onBeforeCompile,key=m.customProgramCacheKey();
        m.onBeforeCompile=function(sh,renderer){
          callback.call(this,sh,renderer);
          if(!sh.fragmentShader.includes('#include <lights_fragment_end>'))return;
          sh.uniforms.ameIrr={value:volume};
          sh.vertexShader='varying vec3 vAmePos;\n'+sh.vertexShader.replace('#include <project_vertex>',`
            #include <project_vertex>
            vAmePos=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
          `);
          sh.fragmentShader='varying vec3 vAmePos;\nuniform highp sampler3D ameIrr;\n'+sh.fragmentShader.replace('#include <lights_fragment_end>',`
            vec3 ameCoord=((vAmePos+vec3(12.4,.15,141.))/vec3(.55,.55,.75)+.5)/vec3(49.,22.,214.);
            vec4 ameI=texture(ameIrr,ameCoord);
            irradiance=irradiance*ameI.a+ameI.rgb*ameI.rgb*8.03;
            #include <lights_fragment_end>
          `);
        };
        m.customProgramCacheKey=()=>key+':ame3dirr2';m.needsUpdate=true;
      }
    });
    attached=true;
  }
  const excluded=new Set();
  const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  const virtual=camera.clone();virtual.name='Wet street · virtual reflected lens';
  const lineOfSight=new T.Vector3(),up=new T.Vector3(),clip=new T.Plane(),cv=new T.Vector4(),q=new T.Vector4();
  const reflection={ texture:mirror.texture,matrix:new T.Matrix4(),enabled:true,
    exclude(obj){if(obj)excluded.add(obj);mirrorPending=true;return obj;},excludeList:excluded };
  const lastMirror=new T.Vector3(1e4,1e4,1e4),lastAngle=new T.Quaternion();
  function reflect(){
    camera.updateMatrixWorld();
    virtual.position.copy(camera.position); virtual.position.y*=-1;
    camera.getWorldDirection(lineOfSight);lineOfSight.y*=-1;
    up.set(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;
    virtual.up.copy(up);virtual.lookAt(lineOfSight.add(virtual.position));virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    reflection.matrix.copy(bias).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
    // Oblique near plane keeps pavement undersides out of the mirror.
    clip.normal.set(0,1,0);clip.constant=-.007;clip.applyMatrix4(virtual.matrixWorldInverse);
    cv.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const e=virtual.projectionMatrix.elements;
    q.set((Math.sign(cv.x)+e[8])/e[0],(Math.sign(cv.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    const a=cv.dot(q);
    if(Math.abs(a)>.00001){
      cv.multiplyScalar(2/a);e[2]=cv.x;e[6]=cv.y;e[10]=cv.z+1;e[14]=cv.w;
    }
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    const hidden=[];
    for(const obj of excluded)if(obj.visible){obj.visible=false;hidden.push(obj);}
    try{
      renderer.setRenderTarget(mirror);renderer.render(scene,virtual);
    } finally { for(const o of hidden)o.visible=true; }
    lastMirror.copy(camera.position);lastAngle.copy(camera.quaternion);mirrorPending=false;
  }

  const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const mat=(frag,sets)=>new T.ShaderMaterial({
    vertexShader:passVertex,fragmentShader:frag,depthWrite:false,depthTest:false,toneMapped:false,
    uniforms:Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,{value:v}]))
  });
  const exposure=mat(exposureFrag,{frameTex:frame.texture,lastExposure:meter[0].texture,dt:.016,firstFrame:1});
  const glow=mat(glowFrag,{src:frame.texture,axis:new T.Vector2(),isolate:1});
  const lens=mat(lensFragment,{src:frame.texture,meter:meter[0].texture,glow:blooms[1].texture,zMap:frame.depthTexture,
    size:new T.Vector2(1,1),limits:new T.Vector2(camera.near,camera.far),retro:0,t:0,useAO:1});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),lens);quad.frustumCulled=false;post.add(quad);
  const size=new T.Vector2();
  const stats={hdr:half,software:soft,calls:0,triangles:0,quality,style,renderWidth:0,renderHeight:0};
  function pass(material,tgt){quad.material=material;renderer.setRenderTarget(tgt);renderer.render(post,ortho);}
  function resize(w,h) {
    renderer.getDrawingBufferSize(size);
    const aspect=(size.x||w||1)/(size.y||h||1);
    const cap=quality==='low'?640:style==='ps2'?856:quality==='high'?1920:1440;
    const scale=Math.min(1,cap/Math.max(size.x,size.y));
    const W=Math.max(4,Math.round((size.x||w||1)*scale)),H=Math.max(4,Math.round(W/aspect));
    const samples=(style==='cinema'&&quality!=='low'&&half)?Math.min(supportedSamples,quality==='high'?4:2):0;
    if(frame.samples!==samples){frame.dispose();frame.samples=samples;}
    frame.setSize(W,H);
    frame.texture.magFilter=style==='ps2'?T.NearestFilter:T.LinearFilter;frame.texture.needsUpdate=true;
    const m=quality==='low'?.42:quality==='high'?.77:.56;
    mirror.setSize(Math.max(4,Math.round(W*m)),Math.max(4,Math.round(H*m)));
    for(const b of blooms)b.setSize(Math.max(2,Math.round(W/4)),Math.max(2,Math.round(H/4)));
    lens.uniforms.size.value.set(W,H);
    lens.uniforms.limits.value.set(camera.near,camera.far);
    lens.uniforms.retro.value=style==='ps2'?1:0;
    lens.uniforms.useAO.value=quality==='low'?0:1;
    renderer.shadowMap.enabled=quality!=='low';
    key.castShadow=renderer.shadowMap.enabled;
    renderer.shadowMap.needsUpdate=renderer.shadowMap.enabled;
    mirrorPending=true;
    Object.assign(stats,{quality,style,renderWidth:W,renderHeight:H,samples:frame.samples});
  }
  function setStyle(next) {style=next==='ps2'?'ps2':'cinema'; resize();}
  function setQuality(next) {quality=['low','medium','high'].includes(next)?next:(soft?'low':'medium');resize();}
  function render(time=0,dt=1/60) {
    if(!attached)patchScene();
    if(dirty)bake();
    if(first)resize();
    frameId++;
    skyTime.value=time;elapsed+=Math.min(.15,Math.max(0,dt));
    if(renderer.shadowMap.enabled&&camera.position.distanceToSquared(lastShadow)>42){
      lastShadow.copy(camera.position);
      key.target.position.set(camera.position.x,1.3,camera.position.z-7.2);
      key.position.copy(key.target.position).add(angular);
      renderer.shadowMap.needsUpdate=true;
    }
    const moved=lastMirror.distanceToSquared(camera.position)>.000006||1-Math.abs(camera.quaternion.dot(lastAngle))>.000001;
    if(reflection.enabled&&(first||mirrorPending||elapsed>.62||(moved&&(quality!=='low'||frameId%2===0)))){
      reflect();elapsed=0;
    }
    renderer.setRenderTarget(frame);renderer.render(scene,camera);
    stats.calls=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;
    const idx=frameId%2;
    exposure.uniforms.lastExposure.value=meter[1-idx].texture;
    exposure.uniforms.dt.value=Math.min(.15,dt);exposure.uniforms.firstFrame.value=first?1:0;
    pass(exposure,meter[idx]);lens.uniforms.meter.value=meter[idx].texture;
    glow.uniforms.src.value=frame.texture;glow.uniforms.axis.value.set(1.2/blooms[0].width,0);glow.uniforms.isolate.value=1;
    pass(glow,blooms[0]);
    glow.uniforms.src.value=blooms[0].texture;glow.uniforms.axis.value.set(0,1.2/blooms[0].height);glow.uniforms.isolate.value=0;
    pass(glow,blooms[1]);
    lens.uniforms.t.value=time;
    pass(lens,null);
    first=false;
  }
  return {render,resize,setStyle,setQuality,reflection,addBounce,stats,refreshMaterials:patchScene};
}
