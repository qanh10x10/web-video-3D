// Ameagari / old timber & stucco houses. Dimensions are metres.
// Geometry is built in a lot frame: s runs along the street, y is up,
// d is the distance out from the centreline. Batches share physical-scale UVs.
export function buildArchitecture({THREE:T,scene,centerX,materials={},colliders=[],bounceLights=[]}) {
  const district = new T.Group(); district.name='Ameagari / residential blocks'; scene.add(district);
  let seed=0x391bb17;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const range=(a,b)=>a+(b-a)*rand(), choose=xs=>xs[Math.floor(rand()*xs.length)];
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k], len=p=>Math.hypot(p[0],p[1],p[2]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=p=>mul(p,1/(len(p)||1)), X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  const colors=new Map();
  function col(c){
    if(Array.isArray(c))return c;
    if(!colors.has(c)){const a=new T.Color(c);colors.set(c,[a.r,a.g,a.b]);}
    return colors.get(c)
  }
  const shade=(c,k)=>mul(col(c),k), W=0xffffff;
  const palette={mortar:0xd5c9b1, wood:0x825e47, concrete:0x9e988f, block:0xa29e93, tile:0x46505d, metal:0x8c938f};
  const M={};
  for(const [k,tint] of Object.entries(palette)){
    const m=materials[k]?.clone?.() || new T.MeshStandardMaterial({color:tint,roughness:.86,metalness:0});
    m.vertexColors=true;m.name='Homes / '+k;
    M[k]=m;
  }
  // Window textures carry a gentle interior falloff, fabric folds, lamp shade silhouettes
  // and rows of blinds. All are generated once, not drawn as live HTML overlays.
  function sheet(w,h,paint){
    if(typeof document==='undefined')return null;
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d');if(!c)return null;paint(c);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  }
  const windows=sheet(1024,512,c=>{
    for(let j=0;j<8;j++){
      c.save();c.translate(j%4*256,Math.floor(j/4)*256);
      c.beginPath();c.rect(0,0,256,256);c.clip();
      const grad=c.createLinearGradient(0,0,0,256);
      grad.addColorStop(0,'#aca498');grad.addColorStop(.14,'#ede5d7');grad.addColorStop(.37,'#fff8ef');grad.addColorStop(.81,'#e1d8c9');grad.addColorStop(1,'#aaa193');
      c.fillStyle=grad;c.fillRect(0,0,256,256);
      if(j<4){
        const folds=9+j;
        for(let x=0;x<256;x++){
          const p=x/256*folds*Math.PI*2+.5*Math.sin(x*.12+j);
          c.fillStyle='rgba(60,45,33,'+(.13+.105*Math.sin(p)+.018*Math.sin(2.2*p))+')';
          c.fillRect(x,0,1,256);
        }
        if(j===0||j===2){
          c.fillStyle='rgba(63,47,37,.22)';c.fillRect(0,177,256,5);
          c.fillStyle='rgba(76,61,46,.34)';
          for(let y=0;y<173;y+=11)c.fillRect(0,y,256,2.6);
        }
      }else if(j===5||j===6){
        const x=j===5?66:175;c.fillStyle='rgba(68,45,33,.6)';
        c.fillRect(x-1,0,3,47);c.beginPath();c.moveTo(x-9,43);c.lineTo(x+9,43);c.lineTo(x+33,64);c.lineTo(x-33,64);c.fill();
        const glow=c.createRadialGradient(x,68,0,x,68,111);glow.addColorStop(0,'rgba(255,250,219,.83)');glow.addColorStop(1,'rgba(255,255,230,0)');c.fillStyle=glow;c.fillRect(0,0,256,256);
        c.fillStyle='rgba(40,29,22,.48)';c.fillRect(0,222,256,40);
        for(let i=0;i<7;i++){const h=range(10,48);c.fillRect(range(1,250),222-h,range(6,25),h);}
      }else{
        c.fillStyle='rgba(96,76,55,.32)';
        for(let i=6;i<256;i+=14)c.fillRect(0,i,256,2);
      }
      for(let n=0;n<1350;n++){
        c.fillStyle=rand()<.5?'rgba(15,15,15,.056)':'rgba(255,255,255,.11)';c.fillRect(rand()*256,rand()*256,1.5,1.3);
      }
      c.restore();
    }
  });
  const names=['青木','佐藤','小林','松本','山本','井上','石川','中村','高橋','木村','田中','西村','森','吉田','渡辺','鈴木'];
  const plates=sheet(1024,512,c=>{
    for(let i=0;i<16;i++){
      c.save();c.translate(i%4*256,Math.floor(i/4)*128);
      c.fillStyle='#183746';c.fillRect(0,0,256,128);c.strokeStyle='#e8e8dc';c.lineWidth=3;c.strokeRect(8,8,240,112);
      c.fillStyle='#f1f0dd';c.font='bold 41px "Noto Sans CJK JP","Yu Gothic",sans-serif';
      c.textAlign='center';c.fillText(names[i],128,54);
      c.font='bold 47px Arial,sans-serif';c.fillText('3 – '+(i+7),128,106);
      c.restore()
    }
  });
  M.window=new T.MeshBasicMaterial({vertexColors:true,map:windows,fog:true}); M.window.name='Homes / curtained light';
  M.plate=new T.MeshStandardMaterial({vertexColors:true,map:plates,roughness:.67}); M.plate.name='Homes / enamel plaques';
  M.light=new T.MeshBasicMaterial({vertexColors:true,fog:true});M.light.name='Homes / porcelain sconces';
  let buffers,sign=1,world,side=1,z0=0,slope=0,sector;
  const reset=()=>{buffers=new Map()};
  function lot(side0,z){
    side=side0;z0=z;sign=-side;slope=(centerX(z+3.9)-centerX(z-3.9))/7.8;
    const cx=centerX(z);
    world=([s,y,d])=>[cx+slope*s+side*d,y,z+s];
  }
  function blockEnd(){
    for(const [key,b] of buffers){
      const geo=new T.BufferGeometry();
      for(const [attr,values,size] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.u,2]])
        geo.setAttribute(attr,new T.Float32BufferAttribute(values,size));
      geo.setIndex(b.i);geo.computeBoundingBox();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,M[key]);mesh.name='Homes / '+sector+' / '+key;
      mesh.castShadow=key!=='light'&&key!=='window'&&key!=='plate';mesh.receiveShadow=true;
      mesh.matrixAutoUpdate=false;mesh.updateMatrix();district.add(mesh)
    }
    reset();
  }
  // Outward-normal winding (including mirrored houses); split normals at corners.
  function quad(k,a,b,c,d,tint=W,dir=1,uv=null,ao=null){
    let buf=buffers.get(k);
    if(!buf){buf={p:[],n:[],c:[],u:[],i:[]};buffers.set(k,buf)}
    const A=world(a),B=world(b),C=world(c),D=world(d);
    const h=sign*dir, n=mul(unit(cross(sub(B,A),sub(D,A))),h),idx=buf.p.length/3;
    if(!uv){
      const period=k==='block'?1.6:2;
      const u=len(sub(b,a))/period,v=len(sub(d,a))/period;
      uv=[0,0,u,0,u,v,0,v]
    }
    buf.p.push(...A,...B,...C,...D);
    buf.n.push(...n,...n,...n,...n);buf.u.push(...uv);
    const rgb=col(tint);
    if(ao){for(const f of ao)buf.c.push(rgb[0]*f,rgb[1]*f,rgb[2]*f)}
    else buf.c.push(...rgb,...rgb,...rgb,...rgb);
    if(h>0)buf.i.push(idx,idx+1,idx+2,idx,idx+2,idx+3);
    else buf.i.push(idx,idx+2,idx+1,idx,idx+3,idx+2)
  }
  function box(k,s,y,d,w,h,t,c=W,noBack=false){
    const L=s-w/2,R=s+w/2,B=y-h/2,A=y+h/2,F=d-t/2,H=d+t/2;
    quad(k,[L,B,F],[R,B,F],[R,A,F],[L,A,F],c,-1);
    if(!noBack)quad(k,[L,B,H],[R,B,H],[R,A,H],[L,A,H],c);
    quad(k,[L,B,F],[L,B,H],[L,A,H],[L,A,F],c);
    quad(k,[R,B,F],[R,B,H],[R,A,H],[R,A,F],c,-1);
    quad(k,[L,A,F],[R,A,F],[R,A,H],[L,A,H],c,-1);
    if(B>.025)quad(k,[L,B,F],[R,B,F],[R,B,H],[L,B,H],c)
  }
  function front(k,s,y,d,w,h,c,uv=null,ao=null){
    quad(k,[s-w/2,y-h/2,d],[s+w/2,y-h/2,d],[s+w/2,y+h/2,d],[s-w/2,y+h/2,d],c,-1,uv,ao)
  }
  function tube(k,a,b,r,c=W,n=6,cap=false){
    const axis=unit(sub(b,a)),p=unit(cross(axis,Math.abs(axis[1])>.98?X:Y)),q=cross(axis,p);
    const ring=i=>add(mul(p,r*Math.cos(2*Math.PI*i/n)),mul(q,r*Math.sin(2*Math.PI*i/n)));
    let l=ring(0);
    for(let i=1;i<=n;i++){
      const u=ring(i);quad(k,add(a,l),add(a,u),add(b,u),add(b,l),c);
      if(cap){quad(k,b,add(b,l),add(b,u),b,c);quad(k,a,add(a,u),add(a,l),a,c);}
      l=u;
    }
  }
  function keyUV(i,cols,rows,reverse=false){
    const x=i%cols/cols+.003,y=1-(Math.floor(i/cols)+1)/rows+.004;
    const X=x+1/cols-.006,Y=y+1/rows-.008;
    return reverse?[X,y,x,y,x,Y,X,Y]:[x,y,X,y,X,Y,x,Y]
  }
  function emit(s,y,d,color,intensity,radius){
    const [x,,z]=world([s,y,d]);bounceLights.push({x,y,z,color,intensity,radius})
  }
  
  function windowSet(s,y,d,w,h,lit,style,balcony=false){
    // Two sliding panes behind deep reveals and a rail, with optional exterior lattice.
    const frame=choose([0x645f57,0x524e4a,0x888780,0x777370]),base=choose([0x754926,0x9d9380,0x8f7a69]);
    const shadeType=choose([0,1,2,3,4,5,6,7]);
    const illum=lit?shade(choose([0xffc57a,0xffbb6b,0xffd693,0xffbd82,0xffd6a1]),range(1.35,2.35)):shade(choose([0x48617a,0x5c6372,0x354556,0x343e4a]),range(.55,.98));
    front('metal',s,y,d-.011,w+.21,h+.18,0x50525c);
    front('window',s,y,d-.036,w,h,illum,keyUV(shadeType,4,2,side<0),lit?[.72,.69,.96,.99]:[.49,.43,.92,.98]);
    if(lit)emit(s,y,d-.33,0xffac5c,1.2+w*.39,3.9+w*.45);
    for(const j of [-1,1]){
      box('metal',s+j*w*.5,y,d-.071,.055,h+.09,.105,frame,true);
      box('metal',s,y+j*h*.5,d-.075,w+.11,.06,.12,frame,true);
    }
    box('metal',s+.018,y,d-.074,.048,h,.068,frame,true);
    box('metal',s,y-h*.5-.064,d-.104,w+.26,.074,.25,0xacaba5,true);
    if(style===1||style===3){
      // Timber transoms and shoji; keep irregular, not every home is a traditional facade.
      const nc=w>1.65?6:4, nr=h>1.24?4:3;
      for(let j=1;j<nc;j++)if(j!==nc/2)front('wood',s+w*(j/nc-.5),y,d-.062,.022,h,base);
      for(let j=1;j<nr;j++)front('wood',s,y+h*(j/nr-.5),d-.064,w,.021,base);
    }else if(style===2||rand()<.52){
      box('metal',s,y+h*.23,d-.073,w,.034,.056,frame,true);
      if(style===2){
        const ww=.30+rand()*.21;
        box('wood',s-w*.5-ww*.5-.045,y,d-.078,ww,h+.11,.092,0xcbb699,true);
        for(let j=1;j<9;j++)front('metal',s-w*.5-ww*.5-.045,y+h*(j/9-.5),d-.128,ww,.018,0x605c52)
      }
    }
    if(!balcony){
      // Shallow galvanized rain visor, bent lip and two dark brackets.
      box('metal',s,y+h*.5+.145,d-.153,w+.31,.056,.405,0x777c7e);
      box('metal',s,y+h*.5+.117,d-.351,w+.32,.066,.034,0x53585d);
      for(const j of [-1,1])box('metal',s+j*w*.42,y+h*.5+.075,d-.119,.055,.10,.238,0x585453)
    }
    if(rand()<.39&&!balcony){
      for(const j of [-1,1])box('metal',s,y+j*h*.28,d-.184,w+.10,.037,.044,0x645c56);
      const count=Math.ceil(w/.14);
      for(let j=0;j<=count;j++)box('metal',s+w*(j/count-.5),y,d-.182,.016,h*.65,.02,frame)
    }
  }
  function balcony(s,y,d,w){
    const f=d-.82;
    box('concrete',s,y,d-.375,w+.14,.16,.9,0xb9b2a4);
    box('metal',s,y-.047,f-.024,w+.19,.11,.04,0x777873);
    const trim=choose([0xa4896e,0x8d8b82,0x635c56]),panel=rand()<.43;
    for(const i of [-1,1]){
      box('metal',s+i*w*.5,y+.55,f,.051,1.07,.057,trim);
      box('metal',s+i*w*.5,y+1.07,d-.42,.052,.048,.84,trim);
      box('metal',s+i*w*.5,y+.32,d-.42,.035,.042,.84,trim);
      if(panel)box('metal',s+i*w*.5,y+.54,d-.44,.018,.73,.8,shade(trim,.83));
    }
    for(const yy of [.17,.93,1.07])box('metal',s,y+yy,f,w+.102,.043,.045,trim);
    const count=Math.ceil(w/(panel?.49:.136));
    if(panel)box('metal',s,y+.55,f+.023,w,.72,.02,shade(trim,.79));
    for(let i=1;i<count;i++)box('metal',s+w*(i/count-.5),y+.59,f,.021,.95,.024,trim);
    if(rand()<.63){
      for(const j of [-1,1])tube('metal',[s+j*w*.39,y+1.04,f],[s+j*w*.39,y+1.99,f+.061],.012,0xbabbb1);
      tube('metal',[s-w*.46,y+1.97,f+.064],[s+w*.46,y+1.97,f+.064],.015,0xb2b2a6)
    }
  }
  function entry(s,d,i){
    const lit=i%5!==2;
    box('concrete',s,.115,d-.468,1.89,.23,.967,0xc9c1b2);
    box('concrete',s,.195,d-.299,1.68,.16,.61,0xd1c5b5);
    front('wood',s,1.31,d-.024,1.49,2.18,0x6b5c51);
    for(const j of [-1,1]){
      box('wood',s+j*.714,1.32,d-.081,.093,2.23,.17,0x9a887c,true);
      box('wood',s+j*.345,1.305,d-.077,.655,2.06,.068,0xa29780,true);
      front('window',s+j*.345,1.625,d-.119,.548,1.213,lit?shade(0xffbe72,1.27):col(0x485369),keyUV(i%4,4,2));
      for(let x=-2;x<=2;x++)front('wood',s+j*.345+x*.094,1.626,d-.128,.025,1.226,0x867561);
      for(const a of [1.053,1.688,2.224])front('wood',s+j*.345,a,d-.13,.577,.041,0x91816f)
    }
    box('wood',s,2.412,d-.102,1.63,.117,.232,0x675b52);
    box('metal',s+.109,1.02,d-.151,.041,.285,.065,0xf2d199);
    box('wood',s,2.595,d-.466,1.99,.123,1.065,0x87715a);
    box('tile',s,2.683,d-.466,2.10,.068,1.12,0xa6acb2);
    for(const j of [-1,1])box('wood',s+j*.722,2.448,d-.387,.092,.132,.822,0x745c48);
    if(lit){
      const p=s-.884;
      box('metal',p,1.865,d-.10,.192,.356,.183,0x686353);
      box('light',p,1.87,d-.198,.143,.24,.113,shade(0xffc676,3.3));
      for(const y of [1.72,2.013])box('metal',p,y,d-.19,.221,.038,.222,0x655347);
      emit(p,1.86,d-.40,0xffa656,1.82,4.2)
    }
  }
  function fence(s1,s2,offset,type,height,i){
    const w=s2-s1,mid=(s1+s2)*.5;
    if(w<.1)return;
    const h=type===0?height:type===1?.57:.32;
    box('block',mid,h/2,offset,w,h,.167,choose([0xd5d8cc,0xb1b8aa,0xc1c7ba,0xf3efe1]));
    box('concrete',mid,h+.035,offset,w+.016,.07,.207,0xafb4a7);
    const fr=offset-.088;
    // Dark damp line and patches where the sea air has stained the masonry.
    front('block',mid,.073,fr,w,.145,0x8e957c,null,[.61,.53,.93,.89]);
    if(type===1){
      const hh=height-h-.05;
      const tint=choose([0x968774,0xb5997c,0x8c8177,0xa99381]);
      const n=Math.ceil(w/.153);
      const pitch=w/n;
      for(let j=0;j<n;j++){
        const p=s1+(j+.5)*pitch,dh=hh+range(-.013,.014);
        box('wood',p,h+.049+dh/2,offset,pitch-.013,dh,.048,shade(tint,range(.74,1.13)));
      }
      for(const a of [.18,.81])box('wood',mid,h+hh*a,offset+.05,w,.065,.058,0x7d7168);
      box('metal',mid,height+.021,offset,w+.03,.055,.107,0x777a6d);
    }else if(type===2){
      // Mild-steel sliding grating on a low kerb.
      const n=Math.max(2,Math.ceil(w/.117)),tint=choose([0x454849,0x637077,0x74736c]);
      for(let j=0;j<=n;j++){
        const broad=j%8===0||j===n;
        box('metal',s1+w*j/n,(height+h)/2,offset,broad?.045:.022,height-h,broad?.049:.024,tint)
      }
      for(const a of [.115,.83,1])box('metal',mid,h+(height-h)*a,offset,w,.04,.061,tint);
    }else if(type===3){
      for(let y=h+.105;y<height;y+=.137)box('wood',mid,y,offset,w,.115,.058,shade(0xafa08a,range(.64,1.14)));
      for(let j=0;j<=Math.floor(w/1.7);j++)box('metal',s1+.071+j*1.7,(h+height)/2,offset+.062,.045,height-h,.062,0x676861)
    }else if(type===0&&height>1.3){
      if(i%2===0){
        for(let j=.20;j<w-.08;j+=.41){
          // Recesses in the ornamental breeze-block course.
          front('metal',s1+j,h-.254,fr,.28,.114,0x343936);
          for(const a of [-1,1])front('concrete',s1+j+.055*a,h-.254,fr-.004,.019,.114,0xbcbfac)
        }
      }else for(let a=.13;a<w-.16;a+=1.2)box('concrete',s1+a,h*.51,offset-.056,.057,h*.97,.071,0xcecec0)
    }
  }
  function boundary(gate,i){
    const d=3.142+range(0,.117)+(i%7===4?.21:0);
    const type=choose([0,0,0,1,1,2,2,3]);
    const h=type===0?choose([1.02,1.42,1.62]):range(1.16,1.68);
    const ph=Math.max(1.305,h+.105);
    fence(-4.184,gate-.88,d,type,h,i);fence(gate+.88,4.184,d,type,h,i);
    const post=choose([0xdfdccb,0xaaaaa0,0xc3beb3,0xd4c7af]);
    for(const a of [-1,1]){
      const r=gate+a*.813;
      box('concrete',r,ph/2,d,.246,ph,.307,post);
      box('concrete',r,ph+.048,d,.306,.096,.367,shade(post,.75));
      box('concrete',r,.119,d,.277,.226,.326,shade(post,.71))
    }
    const p=gate+.813;
    front('plate',p,ph-.229,d-.158,.218,.115,W,keyUV((i*7+(side===1?1:0))%16,4,4,side<0));
    box('metal',p,ph-.498,d-.173,.19,.093,.041,0x6d6e6c);
    front('metal',p,ph-.496,d-.196,.151,.018,0x2d2c2d);
    box('metal',gate-.818,1.14,d-.168,.098,.163,.057,0x77756f);
    front('metal',gate-.818,1.17,d-.199,.056,.056,0x343331);
    if(i%3!==2){
      const gateColor=choose([0x524c43,0x626562,0x737978]);
      const gh=Math.min(ph-.19,1.227);
      for(const a of [-1,1])box('metal',gate+a*.669,gh*.5+.084,d+.028,.055,gh,.063,gateColor);
      for(const a of [.09,.23,gh-.131,gh+.044]) box('metal',gate,a,d+.028,1.353,.044,.074,gateColor);
      for(let j=-6;j<=6;j++)box('metal',gate+j*.099,gh*.5+.073,d+.028,j===0?.041:.022,gh,.027,gateColor);
      box('metal',gate+.069,.85,d-.005,.038,.221,.047,0xb3a890);
    }else{
      box('concrete',gate,.062,d+.139,1.413,.12,.81,0xb0b4ac);
      for(let j=1;j<4;j++)box('concrete',gate,.065,d+.33+j*.262,1.27,.13,.239,0xc3c7be)
    }
  }
  function roof(w,base,d,depth,gable,rise,i){
    const ext=.518,H=base+.12,clr=choose([0x8b9bae,0xa1b0b9,0xa7a7a2,0x9a8b80,0xb3b1ad]);
    const R=(gable?w:depth)*.5+ext,A=(gable?depth:w)*.5+ext;
    // The soffit rises above the bearing line. Fill this short return fully so
    // that no sky or far wall peeks through when viewed at the gutter line.
    const returnH=rise*ext/R+.022;
    box('wood',0,base+returnH*.5,d+depth*.5,w+.007,returnH+.024,depth+.008,0x836c55);
    const back=d+depth*.5;
    const point=(along,across,lift)=>gable?[across,lift,back+along]:[along,lift,back+across];
    // Each sloping roof has a dark exposed soffit, tiled cap, gutter and rolled ridges.
    for(const f of [-1,1]){
      const top=(a,t,dy=0)=>point(a,t*f*R,H+rise*(1-t)+dy);
      const dir=gable?f:-f;
      quad('tile',top(-A,0),top(A,0),top(A,1),top(-A,1),clr,dir);
      quad('wood',top(-A,0,-.126),top(A,0,-.126),top(A,1,-.126),top(-A,1,-.126),0x746355,-dir);
      quad('wood',top(-A,1,-.126),top(A,1,-.126),top(A,1),top(-A,1),0x8e795f,gable?-f:f);
      for(const a of [-1,1]){
        const n0=top(a*A,0,-.138),n1=top(a*A,1,-.138);
        quad('wood',n0,n1,top(a*A,1),top(a*A,0),0xc7bfae,(gable?1:-1)*f*a);
        tube('tile',top(a*A,0,.045),top(a*A,1,.045),.067,clr,5);
      }
      tube('metal',top(-A,1,-.075),top(A,1,-.075),.065,0x707579,7);
      // Barrel tiles stand proud of the painted courses along the eave.
      if(f<0||gable){
        const n=Math.round(2*A/.287);
        for(let j=1;j<n;j++){
          const a=A*(2*j/n-1);
          tube('tile',top(a,gable?.23:.04,.016),top(a,1.009,.016),.029,shade(clr,.88+rand()*.27),4);
        }
      }
    }
    const ridge=point(-A-.08,0,H+rise+.047),end=point(A+.08,0,H+rise+.047);
    tube('tile',ridge,end,.125,clr,8);
    for(const a of [-1,1]){
      const e=point(a*(A-ext),0,H+rise-.13);
      const e0=point(a*(A-ext),-R+ext,base+returnH-.019),e1=point(a*(A-ext),R-ext,base+returnH-.019);
      // Triangular gable, timber lattice and round louvred attic vent.
      const dr=gable?a:-a;
      quad('mortar',e0,e1,e,add(e,mul(gable?X:Z,-.018)),0xdcd3c1,dr,null,[.79,.79,.61,.61]);
      if(gable&&a===-1){
        box('wood',0,base+.4*rise,d-.046,.097,.85*rise,.09,0xa28c74);
        box('wood',0,base+.131,d-.06,w,.107,.112,0x88725a);
        front('metal',0,base+.44*rise,d-.103,.62,.315,0x454542);
        for(let y=-2;y<=2;y++)box('metal',0,base+.44*rise+.061*y,d-.124,.669,.026,.057,0x92928a,true)
      }
    }
    // A downpipe with elbows connecting the trough to a lower house corner.
    const sx=(i%2?1:-1)*(w*.5-.135),pipeD=d-.103;
    const a= [sx,.18,pipeD],b=[sx,base-.342,pipeD],c=[sx,H-.061,d-.52];
    tube('metal',a,b,.043,0xb7afa3,7);
    const bend=gable?[Math.sign(sx)*(w*.5+.518),H-.079,d-.195]:c;
    tube('metal',b,bend,.043,0xb7afa3,7);
    tube('metal',[sx,.05,d-.314],a,.041,0x99a09b,7);
    for(let h=.41;h<base-.33;h+=1.49)tube('metal',[sx,h,pipeD],[sx,h+.041,pipeD],.053,0x686d69);
  }
  function house(i){
    const w=range(6.15,7.22),d=range(4.55,5.23),depth=range(5.15,6.5);
    const h=range(5.59,6.34),E=w*.5;
    const timber=rand()<.42;
    const stucco=choose([0xd0ccbd,0xffebce,0xdcdcde,0xb0c2c8,0xc6ccd2,0xb1af9c,0xdfd3bd,0xeadac8]);
    const cladding=choose([0xb8a58f,0xbdaca0,0xaea89a,0xd6c5b0]);
    const gate=i%2===0?1.55:-1.55,j=gate>0?1:-1;
    box('concrete',0,.214,d+depth/2-.031,w+.057,.428,depth+.063,0x9b9f95);
    // Sides exposed between houses; the street elevation uses a separate AO gradient.
    for(const e of [-1,1]){
      quad('mortar',[e*E,.42,d],[e*E,.42,d+depth],[e*E,h,d+depth],[e*E,h,d],shade(stucco,.82),-e,null,[.64,.7,.76,.68]);
      const sy=3.78+(i%3)*.195; const a=d+1.199,b=d+2.39,p=e*(E+.012);
      quad('window',[p,sy,a],[p,sy,b],[p,sy+1.3,b],[p,sy+1.3,a],0x354151,-e,keyUV(2,4,2));
      for(const r of [a,b,(a+b)*.5])box('metal',p,sy+.64,r,.067,1.4,.046,0x77776e);
      for(const r of [sy,sy+1.3])box('metal',p,r,(a+b)*.5,.133,.055,b-a+.12,0x71706a);
    }
    quad('mortar',[-E,.42,d+depth],[E,.42,d+depth],[E,h,d+depth],[-E,h,d+depth],stucco);
    function face(low,high,k,tint,ao){
      const a=w/2;front(k,0,(low+high)/2,d,w,high-low,tint,[0,low/2,a,low/2,a,high/2,0,high/2],ao)
    }
    face(.414,1.25,timber?'wood':'mortar',timber?cladding:stucco,[.58,.49,.92,.88]);
    face(1.25,3.01,timber?'wood':'mortar',timber?cladding:stucco,[.88,.92,.63,.66]);
    face(3.01,h-.45,'mortar',stucco,[.91,.94,.96,.85]);
    face(h-.45,h+.04,'mortar',stucco,[.85,.96,.45,.47]);
    box('wood',0,3.012,d-.056,w+.064,.124,.146,0xa6957d);
    box('wood',0,h-.068,d-.059,w+.231,.147,.186,0x9a8875);
    for(const a of [-1,1])box('wood',a*(E-.039),h*.5+.186,d-.038,.102,h-.37,.106,0x9d8773);
    if(timber)for(let a=-E+.22;a<E-.14;a+=.289)box('wood',a,1.69,d-.021,.031,2.56,.041,0x887964,true);
    if(!timber&&i%4===1){
      for(let k=1;k<=9;k++)front('metal',0,.465+k*.245,d-.002,w-.102,.011,0x837f72)
    }
    entry(gate,d,i);
    const lit0=i%3===1||rand()<.55;
    windowSet(-j*1.24,1.638,d,range(1.54,2.29),range(1.26,1.50),lit0,i%4);
    const balconyOn=(i+(side<0?0:1))%3!==1,upperY=4.378+(h-5.9)*.34;
    const lit1=!lit0||rand()<.33;
    windowSet(-j*1.18,upperY,d,range(1.64,2.28),balconyOn?1.845:1.35,lit1,Math.floor(rand()*4),balconyOn);
    windowSet(j*1.535,upperY+.1,d,range(1.015,1.566),1.105,rand()<.38,Math.floor(rand()*4));
    if(balconyOn)balcony(-j*1.18,upperY-1.064,d,range(2.63,3.21));
    if(i%4===0||i%4===3){
      box('metal',0,2.883,d-.266,w+.19,.068,.663,0x818589);
      tube('metal',[-E,2.836,d-.57],[E,2.836,d-.57],.045,0x8a918e);
    }
    // Electricity meter box and conduit on a narrow strip of wall.
    const meterS=-j*(E-.303);
    box('metal',meterS,1.801,d-.083,.248,.365,.152,0xb8bba9);
    front('metal',meterS,1.849,d-.167,.174,.12,0x525752);
    tube('metal',[meterS,.24,d-.052],[meterS,1.685,d-.052],.019,0xbabdb1);
    tube('metal',[meterS,1.916,d-.039],[meterS,h-.22,d-.039],.014,0xa4a79b);
    roof(w,h,d,depth,(i+(side>0?2:0))%4===1,range(1.01,1.81),i);
    if(i%3!==0){
      const s=-j*(E-.818),a=d+depth*.43;
      tube('metal',[s,h-.093,a],[s,h+2.45,a],.021,0x81837d);
      for(let b=-3;b<=3;b++)tube('metal',[s+b*.132,h+2.29,a-.283],[s+b*.132,h+2.29,a+.283],.012,0x83827f,4);
      tube('metal',[s-.5,h+2.29,a],[s+.5,h+2.29,a],.016,0x98998e,4);
    }
    boundary(gate,i)
  }
  reset();
  for(let row=0;row<3;row++){
    sector=row+1;
    for(let i=row*5;i<(row+1)*5;i++){
      for(const k of [-1,1]){
        const z=5-8.4*i+(k===1?-2.8:0);
        lot(k,z);
        house(i);
        // A continuous apron runs under the drainage channel lip and through each gate.
        for(let j=0;j<4;j++){
          const s0=-4.2+j*2.1,s1=s0+2.1;
          const dA=2.805+k*(centerX(z+s0)-centerX(z)-s0*slope),dB=2.805+k*(centerX(z+s1)-centerX(z)-s1*slope);
          quad('concrete',[s0,-.008,dA],[s1,-.008,dB],[s1,-.008,16],[s0,-.008,16],0x8a8f83,-1,null,[.93,.9,.63,.63]);
        }
      }
    }
    blockEnd()
  }
  // Cross street terminations and out-of-focus second row: no empty horizon through side gaps.
  sector='background';
  for(const end of [-120,11]){
    const base=centerX(end),out=end>0?1:-1;
    world=([s,y,d])=>[base+s,y,end+out*d];sign=out;
    box('block',0,.714,.191,23,1.428,.319,0xcacabd);
    box('concrete',0,1.48,.195,23,.105,.383,0xaeb8a4);
    for(const dx of [-7.3,0,7.3]){
      const a=world;world=([s,y,d])=>a([s+dx,y,d]);
      const e=range(5.02,6.63),depth=3.02;
      box('mortar',0,e*.5,depth+2.2,6.79,e,4.4,0xb7c0ba);
      for(let s=-2;s<=2;s+=2)windowSet(s,3.94,depth,1.289,1.23,s===0,0);
      roof(6.8,e,depth,4.4,false,1.19,3);
      world=a
    }
    box('concrete',0,-.11,3.6,32,.193,8,0x878c84)
  }
  for(const k of [-1,1]){
    for(let zz=5;zz>-130;zz-=10){
      lot(k,zz);
      const h=range(5,8.05);
      box('mortar',0,h/2,14.88,10,h,3.6,0x7e8589);
      box('tile',0,h+.063,14.88,10.1,.26,4.19,0x9fa6a5)
    }
  }
  blockEnd();
  return district;
}
