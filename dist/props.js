/* 雨上がり / Street furniture, cables, gardens and one parked kei.
   Dimensions in metres. Repeatable instance batches, local procedural card textures. */
export function buildProps({THREE:T, scene,centerX,materials={},colliders=[],bounceLights=[]}) {
  const group=new T.Group();group.name='Verge · neighbourhood';scene.add(group);
  let seed=109082, rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*rand(), choice=a=>a[Math.floor(rand()*a.length)];
  const V=(x,y,z)=>new T.Vector3(x,y,z), P=Math.PI,H=P/2,TAU=2*P, Y=V(0,1,0);
  const q=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));
  const unitQ=q(), white=0xffffff;
  const boxG=new T.BoxGeometry(), cylG=new T.CylinderGeometry(1,1,1,10),
    rodG=new T.CylinderGeometry(1,1,1,5,1,true), coneG=new T.CylinderGeometry(.76,1,1,12),
    icoG=new T.IcosahedronGeometry(1,0), planeG=new T.PlaneGeometry(),
    potG=new T.CylinderGeometry(1,.74,1,10), torusG=new T.TorusGeometry(1,.047,4,20),
    wideTorus=new T.TorusGeometry(1,.097,5,24);
  const base=new T.MeshStandardMaterial({roughness:.9,metalness:.015}),
    alloy=new T.MeshStandardMaterial({roughness:.47,metalness:.28}),
    glass=new T.MeshStandardMaterial({roughness:.16,metalness:.43}),
    unlit=new T.MeshBasicMaterial({toneMapped:false}),
    batches=new Map(),beams=[];let root=null;
  const m0=new T.Matrix4(), scale=V(1,1,1);
  function add(g,p,s,c,rot=unitQ,mat=base){
    const id=g.id+':'+mat.id;
    let batch=batches.get(id);
    if(!batch){batch={g,mat,items:[]};batches.set(id,batch)}
    m0.compose(p,rot,scale.set(...s));if(root)m0.premultiply(root);
    batch.items.push([m0.clone(),c]);
  }
  function bx(x,y,z,a,b,c,k,rot=unitQ,mat=base){add(boxG,V(x,y,z),[a,b,c],k,rot,mat)}
  function cy(x,y,z,r,h,k,rot=unitQ,mat=base,g=cylG){add(g,V(x,y,z),[r,h,r],k,rot,mat)}
  function orb(x,y,z,w,h,d,k,rot=unitQ,mat=base){add(icoG,V(x,y,z),[w,h,d],k,rot,mat)}
  function rod(a,b,r,c,mat=base,g=rodG){
    const dv=b.clone().sub(a), len=dv.length();if(len<.0001)return;
    const center=a.clone().addScaledVector(dv,.5);
    add(g,center,[r,len+.003,r],c,new T.Quaternion().setFromUnitVectors(Y,dv.normalize()),mat);
  }
  function ring(x,y,z,r,c,rot=unitQ,mat=base,thick=false){
    add(thick?wideTorus:torusG,V(x,y,z),[r,r,r],c,rot,mat)
  }
  function local(x,z,rot=0,y=0){root=new T.Matrix4().makeRotationY(rot).setPosition(x,y,z)}
  function world(x,y,z){const v=V(x,y,z);return root?v.applyMatrix4(root):v}
  function tangent(z){return Math.atan((centerX(z+.4)-centerX(z-.4))/.8)}
  function bounce(p,color,intensity,radius){bounceLights.push({x:p.x,y:p.y,z:p.z,color,intensity,radius})}
  function obstacle(p,r){colliders.push({x:p.x,z:p.z,r})}
  function tex(w,h,paint){
    const canvas=document.createElement('canvas'); canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');paint(ctx,w,h);
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  const blur=tex(128,128,(c,w)=>{
    const gr=c.createRadialGradient(64,64,0,64,64,64);
    for(const [d,a] of [[0,.99],[.2,.77],[.45,.37],[.79,.06],[1,0]])gr.addColorStop(d,'rgba(255,255,255,'+a+')');
    c.fillStyle=gr;c.fillRect(0,0,w,w);
  });
  const shadowMat=new T.MeshBasicMaterial({map:blur,transparent:true,depthWrite:false,color:0x0c0911,opacity:.64,polygonOffset:true,polygonOffsetFactor:-1});
  function contact(x,z,w,d,y=.036){add(planeG,V(x,y,z),[w,d,1],white,q(-H),shadowMat)}
  function bloom(pos,col,w,h,opacity){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:blur,color:col,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    sprite.position.copy(pos);sprite.scale.set(w,h,1);group.add(sprite);
  }
  function label(w,h,paint){
    return new T.MeshStandardMaterial({map:tex(w,h,paint),roughness:.82,side:T.DoubleSide})
  }
  const caution=label(128,384,(c,w,h)=>{
    c.fillStyle='#eca637'; c.fillRect(0,0,w,h);
    c.save();c.beginPath();c.rect(3,0,w-6,h);c.clip();
    for(let i=-125;i<450;i+=91){c.fillStyle='#262423';c.beginPath();c.moveTo(0,i);c.lineTo(w,i+71);c.lineTo(w,i+112);c.lineTo(0,i+41);c.fill()}
    c.restore();c.strokeStyle='#262423'; c.lineWidth=6;c.strokeRect(1,1,w-2,h-2);
    for(let i=0;i<500;i++){c.fillStyle='rgba(81,49,25,.19)';c.fillRect(rand()*w,rand()*h,range(.5,2),range(1,5))}
  });
  const plate=label(256,80,(c,w,h)=>{
    c.fillStyle='#e1b347';c.fillRect(0,0,w,h);c.fillStyle='#33312a';c.textAlign='center';
    c.font='600 18px sans-serif';c.fillText('品川  580',w/2,24);
    c.font='bold 44px sans-serif';c.fillText('あ 25-68',w/2,66);
  });
  const marker=label(160,384,(c,w,h)=>{
    c.fillStyle='#234d63';c.fillRect(0,0,w,h);
    c.strokeStyle='#cfdfd5';c.lineWidth=5;c.strokeRect(5,5,w-10,h-10);
    c.fillStyle='#e1eadd';c.textAlign='center';c.font='bold 61px sans-serif';
    for(let i=0;i<3;i++)c.fillText('夕凪町'[i],80,78+69*i);
    c.fillRect(24,240,112,3);c.font='bold 40px sans-serif';c.fillText('二丁目',80,299);c.fillText('12',80,352);
  });
  const fanMat=label(256,256,(c)=>{
    c.fillStyle='#394345';c.fillRect(0,0,256,256);c.translate(128,128);
    c.fillStyle='#717977';
    for(let i=0;i<5;i++){
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(46,-57,103,-38);c.quadraticCurveTo(122,15,76,51);c.lineTo(0,0);c.fill();c.rotate(TAU/5)
    }
    c.lineWidth=2.5;c.strokeStyle='#aba99b';
    for(let i=13;i<122;i+=9){c.beginPath();c.arc(0,0,i,0,TAU);c.stroke()}
    for(let i=0;i<14;i++){c.beginPath();c.moveTo(0,0);c.lineTo(122,0);c.stroke();c.rotate(TAU/14)}
    c.fillStyle='#aeada3';c.beginPath();c.arc(0,0,18,0,TAU);c.fill();
    c.strokeStyle='#c2bda9';c.lineWidth=9;c.beginPath();c.arc(0,0,123,0,TAU);c.stroke();
  });
  const disk=new T.CircleGeometry(.5,24);
  function AC(s,z){
    const x=centerX(z)+s*2.668;
    local(x,z,tangent(z),.019);
    contact(0,0,.77,1.33,.014);
    const housing=choice([0xb8b6a7,0xa3a399,0x969c9e]);
    for(const d of [-.28,.28]){
      bx(0,.046,d,.368,.086,.092,0x77756f);
      bx(0,.096,d,.335,.024,.09,0x494b47);
    }
    bx(0,.368,0,.324,.523,.805,housing);
    bx(0,.639,0,.343,.029,.833,0xc0beb0,unitQ,alloy);
    add(disk,V(-s*.1635,.37,-.127*s),[.457,.457,1],white,q(0,-s*H),fanMat);
    bx(-s*.169,.36,.279*s,.022,.414,.202,0xacada2);
    bx(-s*.182,.541,.275*s,.006,.044,.149,0x3c6c75);
    for(let j=0;j<8;j++){
      bx(-s*.184,.17+j*.029,.27*s,.006,.011,.14,0x6b7572)
    }
    bx(.04*s,.34,.413*s,.137,.252,.083,0x9c9c90);
    for(let j=0;j<2;j++){
      const a=V(.058*s,.281+j*.057,.456*s), b=V(.094*s,.285+j*.067,.545*s), c=V(.334*s,.4+j*.083,.562*s);
      rod(a,b,.018,0xbdb49e);rod(b,c,.018,0xbdb49e);
    }
    obstacle(V(x,0,z),.43);root=null;
  }
  // A twig cutout card plus a low-poly opaque core: light passes through the outer foliage.
  function leafMaterial(pine=false){
    const map=tex(256,256,(c,W)=>{
      const paints=['#dddcd0','#c4c7bc','#fdfbee','#bbbeb3','#eeedd9','#999f91'];
      for(let i=0;i<(pine?77:63);i++){
        const a=range(0,TAU),r=Math.sqrt(rand())*94,x=124+Math.sin(a)*r,y=129+Math.cos(a)*r*.88;
        c.lineWidth=1.6;c.strokeStyle='#77796a';c.beginPath();c.moveTo(128+(x-128)*.52,136+(y-136)*.6);c.lineTo(x,y);c.stroke();
        const count=pine?13:8;
        for(let k=0;k<count;k++){
          const aa=range(0,TAU),b=range(2,16);
          c.fillStyle=choice(paints);c.beginPath();
          c.ellipse(x+Math.sin(aa)*b,y+Math.cos(aa)*b,pine?range(.68,1.88):range(2.8,5.5),pine?range(8,17):range(4.7,10.5),Math.atan2(y-129,x-124)+H+range(-1.1,1.1),0,TAU);c.fill()
        }
      }
    });
    return new T.MeshStandardMaterial({map,alphaTest:.38,roughness:1,side:T.DoubleSide,alphaToCoverage:true});
  }
  const broad=leafMaterial(),pineLeaf=leafMaterial(true);
  function tuft(p,w,h,d,pine,palette,extra=true){
    const col=choice(palette),yaw=rand()*P;
    orb(p.x,p.y,p.z,w*.57,h*.63,d*.63,new T.Color(col).multiplyScalar(.47),q(.1,yaw,.18));
    let n=extra?3:2;
    for(let i=0;i<n;i++){
      const a=yaw+i*P/n;
      add(planeG,p.clone().add(V(range(-.15,.15)*w,range(-.12,.12)*h,range(-.15,.15)*d)),[2.38*w,2.38*h,1],i>0?choice(palette):col,q(range(-.5,.5),a,range(-.15,.15)),pine?pineLeaf:broad);
    }
    if(extra)add(planeG,p,[2.5*w,2.5*d,1],col,q(-H+range(-.45,.4),yaw),pine?pineLeaf:broad);
  }
  const treeGreens=[0x344d37,0x405c3b,0x51663b,0x68783f,0x45653c,0x526938],
    pineGreens=[0x324934,0x395540,0x3e5237,0x476247,0x394e33,0x536441],
    shrubGreens=[0x4a6836,0x6c8141,0x516936,0x6c8045,0x738442,0x375738];
  function tree(s,z,pine=false,sz=1){
    const x=centerX(z)+s*3.93, yaw=rand()*TAU, h=(pine?6.5:7.25)*sz;
    let last=V(x,.045,z),p=last;
    const bark=choice([0x40382e,0x5f4d3a,0x4b3e34,0x504631]);
    for(let k=0;k<6;k++){
      p=V(x-s*(.21*k+.23*rand()),(k+1)*h/6,z+Math.sin(yaw+k*.68)*.36);
      rod(last,p,.164-.018*k,bark,base,coneG);
      if(k>1){
        const nb=pine?3:4;
        for(let j=0;j<nb;j++){
          let a=yaw+TAU*j/nb+k*2.04;
          const w=range(1.08,2.05)*(k===5?.76:1)*sz;
          let m=p.clone().add(V(Math.sin(a)*w*.53,(pine?.09:.37)*sz,Math.cos(a)*w*.52));
          const tip=p.clone().add(V(Math.sin(a)*w,(pine?range(.06,.48):range(.56,1.12))*sz,Math.cos(a)*w));
          rod(p,m,.045,bark);rod(m,tip,.031,bark);
          const size=range(.76,1.12)*sz;
          tuft(tip,size,size*(pine?.41:.89),size*.88,pine,pine?pineGreens:treeGreens,k<5);
          if(rand()<.76){
            const sprig=m.clone().add(V(Math.sin(a+.95)*.76,.41,Math.cos(a+.95)*.76));
            rod(m,sprig,.018,bark);
            tuft(sprig,.72*sz,(pine?.26:.66)*sz,.7*sz,pine,pine?pineGreens:treeGreens,false);
          }
        }
      }
      last=p;
    }
  }
  const planters=[0x925540,0x904d31,0x9e7354,0x636d69,0x72715b,0x998871,0x565c58];
  function pot(s,z,large=false,flower=false){
    const r=large?range(.165,.224):range(.095,.166),h=r*range(1.28,1.86),x=centerX(z)+s*range(2.505,2.63),body=choice(planters);
    local(x,z,0,.022);
    contact(0,0,3.35*r,3.4*r,.010);
    cy(0,h*.5,0,r,h,body,unitQ,base,potG);
    cy(0,h-.016,0,r*1.075,.043,body);cy(0,h+.006,0,r*.89,.013,0x382b25);
    const ht=large?range(.56,.97):range(.19,.445),w=r*range(1.27,1.74);
    if(large||rand()<.62){
      for(let j=0;j<(large?5:3);j++){
        let a=j*2.39,d=range(.18,1)*w;
        const tip=V(Math.sin(a)*d,h+ht*(1-d*.96),Math.cos(a)*d);
        rod(V(0,h,0),tip,.009,0x555137);
        tuft(tip,w*.75,ht*.37,w*.72,false,shrubGreens,false);
        if(flower&&rand()<.81){
          const c=choice([0x767fa3,0x997ca5,0xc4adbb,0x788ba9,0x9e9cbd]);
          const p=tip.clone().add(V(-s*w*.42,ht*.2,0));
          for(let k=0;k<7;k++){
            const angle=k*2.4;
            orb(p.x+Math.sin(angle)*.038,p.y+.034*rand(),p.z+Math.cos(angle)*.038,.035,.038,.031,new T.Color(c).multiplyScalar(range(.67,1.32)));
          }
        }
      }
    }else{
      for(let j=0;j<13;j++){
        let a=j*2.39;const hh=ht*range(.64,1.1);
        orb(Math.sin(a)*w*.53,h+hh*.47,Math.cos(a)*w*.53,.029,hh*.65,.037,choice(shrubGreens),q(range(.32,.92),a,.08))
      }
    }
    obstacle(V(x,0,z),r);root=null;
  }
  const wireCol=0x1e2329,iron=0x454a4c,zinc=0x787f80;
  function cable(a,b,sag,r,n=12,col=wireCol,drift=.04){
    let last=a;
    for(let i=1;i<=n;i++){
      let t=i/n;
      const p=a.clone().lerp(b,t);p.y-=4*sag*t*(1-t); p.x+=Math.sin(P*t)*drift;
      rod(last,p,r,col);last=p;
    }
  }
  const hedges=[], poles=[], slots=[[-1,7],[1,-8.7],[1,-26.5],[-1,-44],[-1,-62],[1,-80],[1,-99],[-1,-114]];
  const activeGlow=new T.Color(5.9,2.95,.92),glassGlow=new T.Color(2.7,1.2,.27);
  function streetlamp(s,x,z,y){
    // Reach halfway out into the lane, with a triangular brace and pressed metal housing.
    const start=V(x,y+.18,z),elbow=V(x-s*.38,y+.48,z),end=V(x-s*1.25,y+.56,z);
    rod(start,elbow,.043,zinc,alloy);rod(elbow,end,.042,zinc,alloy);
    rod(V(x,y-.25,z),V(x-s*.84,y+.52,z),.024,zinc,alloy);
    const lamp=V(end.x,end.y-.112,z);
    cy(end.x,end.y-.025,z,.058,.12,iron,unitQ,alloy);
    cy(end.x,end.y-.089,z,.204,.092,0x36413e,unitQ,alloy,potG);
    cy(lamp.x,lamp.y-.035,z,.178,.041,0x535d5a,unitQ,alloy);
    cy(lamp.x,lamp.y-.091,z,.151,.076,glassGlow,unitQ,unlit,coneG);
    cy(lamp.x,lamp.y-.131,z,.142,.009,activeGlow,unitQ,unlit);
    const at=V(lamp.x,lamp.y-.17,z);
    bloom(at,0xffa85a,1.92,1.86,.34);bloom(at,0xffbb6c,.8,.72,.58);
    bounce(at,0xffae62,4.65,8.6);
    beams.push(at);
  }
  function makePole(s,z,i){
    const x=centerX(z)+s*2.596,height=range(9.32,10.32),armX=x-s*.205;
    poles.push({s,x,z,height,armX});
    const concrete=materials.concrete?.isMaterial?materials.concrete:base;
    cy(x,height*.5,z,.184,height,concrete===base?0x81847e:0xb1ae9f,unitQ,concrete,coneG);
    contact(x,z,.85,.86);
    cy(x,.12,z,.195,.222,0x62645c);cy(x,1.03,z,.182,1.47,0x66645a);
    for(let y of [.32,1.71,2.28,3.66,4.47,5.055,5.88,6.16,6.919,height-.91,height-.22])
      cy(x,y,z,(.187-y*.0036),.063,iron,unitQ,alloy);
    for(let j=0;j<10;j++)bx(x+((j%2)?1:-1)*.214,2.82+j*.46,z,.18,.023,.026,zinc);
    // Yellow diagonal hazard band, readable from both travel directions.
    for(const d of [1,-1])add(planeG,V(x,1.075,z+.183*d),[.233,1.054,1],white,q(0,d===1?0:P),caution);
    add(planeG,V(x-s*.182,2.3,z),[.201,.485,1],white,q(0,-s*H),marker);
    bx(x+.066,2.71,z+.21,.197,.291,.111,0x8a8a79);
    bx(x+.066,2.75,z+.27,.123,.071,.012,0x324345);
    rod(V(x+.09,.10,z+.17),V(x+.09,5.92,z+.112),.017,0x363538);
    for(let j=0;j<3;j++){
      const y=j===0?height-.32:j===1?height-1.32:6.12, width=j===2?1.28:1.91;
      bx(armX,y,z,width,.072,.103,zinc,unitQ,alloy);
      rod(V(x,y-.6,z),V(armX-.57,y,z),.022,iron);
      rod(V(x,y-.6,z),V(armX+.57,y,z),.022,iron);
      for(let l=0;l<3;l++){
        const px=armX+(l-1)*(j===2?.5:.802);
        cy(px,y+.117,z,.026,.203,iron);
        for(let k=0;k<3;k++)cy(px,y+.11+k*.045,z,.062,.031,0xb9b9a7);
        cy(px,y+.24,z,.034,.058,0x32383a);
      }
    }
    if(i%2!==0){
      const dx=x-s*.425;
      bx(x-s*.276,6.761,z,.764,.062,.484,zinc);
      cy(dx,7.128,z,.234,.714,0x6a7372,unitQ,alloy);
      [6.8,6.937,7.346,7.474].forEach(y=>cy(dx,y,z,.245,.028,0x505c5f));
      cy(dx,7.53,z,.096,.138,0x737979);
      for(const d of [-1,1]){
        cy(dx+.083*d,7.63,z,.043,.172,0x9a9e90);
        cable(V(dx+.083*d,7.698,z),V(armX+d*.804,height-.99,z),.14,.014,8,wireCol,.13*d);
      }
      ring(x,5.83,z+.23,.262,wireCol);
      ring(x,5.81,z+.235,.235,wireCol);
      bx(x-s*.275,5.79,z+.235,.227,.101,.067,0x2a2c2b);
    }
    if(i!==0)streetlamp(s,x,z,i%2?4.21:4.69);
    obstacle(V(x,0,z),.22);
  }
  slots.forEach(([s,z],i)=>makePole(s,z,i));
  for(let i=1;i<poles.length;i++){
    const a=poles[i-1],b=poles[i];
    for(let j=0;j<3;j++){
      for(let k=-1;k<2;k++){
        const y=p=>j===0?p.height-.081:j===1?p.height-1.08:6.36;
        const x=p=>p.armX+k*(j===2?.5:.802);
        cable(V(x(a),y(a),a.z),V(x(b),y(b),b.z),j===2?.49+.078*k:range(.27,.55),j===2?.022:.012,14,wireCol,.052*k);
      }
    }
    // Telecom bundle, slack loops and rain-dripping service lines.
    const h=5.862, a0=V(a.x-a.s*.18,h,a.z), b0=V(b.x-b.s*.18,h,b.z);
    cable(a0,b0,.45,.036,13,0x262a2c);
    cable(a0.clone().add(V(0,-.11,0)),b0.clone().add(V(0,-.11,0)),.632,.021,13,0x1a1f23);
    for(let j=1;j<10;j++){
      const t=j/10, p=a0.clone().lerp(b0,t);p.y-=4*.45*t*(1-t);
      rod(p,V(p.x,p.y-.116-4*.185*t*(1-t),p.z),.009,iron);
    }
    for(let k=0;k<4;k++){
      let s=k%2?1:-1,zz=b.z+range(2,9)+k*1.112,end=V(centerX(zz)+s*4.71,range(4.58,5.44),zz);
      const st=V(b.x-b.s*.13,h+.23*k,b.z);
      cable(st,end,range(.212,.461),.014,9,wireCol,.233*s);
      if(k<2)cable(st.clone().add(V(.069,.04,0)),end.clone().add(V(.02,-.13,0)),.45,.009,8,wireCol,-.15*s)
    }
  }
  // A pair of city bikes against the wall, spokes and carrier included.
  function bicycle(s,z){
    local(centerX(z)+s*2.59,z,tangent(z),.034);
    contact(0,0,.64,2.06,.005);
    const k=choice([0x46606a,0x9e6143,0x889588]);
    for(const dz of [-.558,.558]){
      ring(0,.319,dz,.302,0x242527,q(0,H),base,true);
      ring(-s*.007,.319,dz,.279,0x929692,q(0,H),alloy);
      cy(0,.319,dz,.037,.15,iron,q(0,0,H));
      for(let j=0;j<15;j++){
        let a=j*TAU/15;rod(V(0,.319,dz),V(0,.319+.27*Math.sin(a),dz+.27*Math.cos(a)),.00265,0x96978d)
      }
    }
    const A=V(0,.319,-.558),B=V(0,.292,-.071),C=V(0,.804,-.194),D=V(0,.861,.432),E=V(0,.319,.558);
    for(const [a,b] of [[A,B],[A,C],[C,B],[B,D],[C,V(0,.657,.315)],[D,E]])rod(a,b,.019,k,alloy);
    rod(C,V(0,.94,-.217),.018,zinc);bx(0,.952,-.251,.143,.052,.247,0x332924);
    rod(D,V(0,1.08,.435),.016,zinc);rod(V(-.24,1.08,.435),V(.24,1.08,.435),.013,zinc);
    for(let j of [-1,1])rod(V(j*.23,1.08,.435),V(j*.23,1.07,.32),.022,wireCol);
    bx(0,.735,.679,.322,.025,.295,iron);
    for(let j=0;j<6;j++){
      let aa=j*.056;
      for(let d of [-1,1]){
        rod(V(.161*d,.74,.542+aa),V(.18*d,.963,.542+aa),.0056,iron);
        rod(V(-.155+aa,.74,.681+.14*d),V(-.155+aa,.963,.681+.15*d),.0056,iron);
      }
    }
    for(let d of [-1,1]){
      bx(.18*d,.963,.681,.017,.012,.311,iron);bx(0,.963,.681+.15*d,.361,.013,.019,iron)
    }
    ring(-s*.024,.292,-.071,.092,iron,q(0,H),alloy);
    rod(B,V(-s*.129,0,-.17),.011,iron);
    for(let j of [-.56,0,.56])obstacle(world(0,0,j),.277);
    root=null;
  }
  const nearPole=(s,z,gap)=>slots.some(([side,pz])=>s===side&&Math.abs(pz-z)<gap);
  const bikes=[[-1,-5.32],[1,-48.16],[-1,-75.58]];
  for(const [s,z] of bikes)bicycle(s,z);
  const nearBike=(s,z,gap)=>bikes.some(([side,bz])=>s===side&&Math.abs(bz-z)<gap+1.05);
  for(const s of [-1,1])for(let i=0;i<=14;i++){
    const lot=5-i*8.4+(s===1?-2.8:0), gate=lot+(i%2===0?1.55:-1.55),ac=lot+(i%2===0?-1.78:1.78);
    const useAC=!nearBike(s,ac,.5)&&!nearPole(s,ac,.92)&&(i<2||rand()>.34);
    if(useAC)AC(s,ac);
    if((i+(s===1?2:0))%3===0||i===1&&s===1){
      tree(s,lot-4.2,(i+s)%2===0,range(.87,1.16));
    }
    const offset=i%2===0?-1:1;
    if(i<3||rand()>.17){
      const nb=i<3?5:Math.floor(range(2,6));
      for(let j=0;j<nb;j++){
        let z=gate+offset*(1.06+.491*j);
        if(nearPole(s,z,.585)||nearBike(s,z,.38)||useAC&&Math.abs(z-ac)<.73)continue;
        pot(s,z,j%3===0,j%3===1||i<2&&j===0);
      }
    }
    // A clipped garden hedge above a wall, punctuated with less formal growth.
    if((i+(s===1?2:1))%4===0){
      for(let k=0;k<7;k++){
        const z=lot-2.79+.66*k;
        if(Math.abs(z-gate)<.946)continue;
        const x=centerX(z)+s*3.52;
        tuft(V(x,range(1.17,1.59),z),.539,.653,.68,false,shrubGreens,false);
        bx(x,.615,z,.64,1.23,.76,0x243d29)
      }
    }
  }
  // Small 3.35 m kei wagon with window pillars, headlamp optics and yellow registration.
  function kei(){
    const z=-96.75,x=centerX(z)+.37;
    local(x,z,tangent(z)-.082);
    const body=0x687d81, edge=0x36484b, trim=0x272e31, glassC=0x253748,chrome=0x989f9e;
    contact(0,0,2.06,4.63,.013);
    bx(0,.358,0,1.255,.32,3.09,trim);
    bx(0,.632,0,1.406,.632,3.267,body,unitQ,alloy);
    bx(0,.919,-.141,1.39,.107,2.97,body,unitQ,alloy);
    bx(0,1.284,-.327,1.358,.77,2.51,body,unitQ,alloy);
    bx(0,1.694,-.337,1.37,.061,2.518,body,unitQ,alloy);
    bx(0,1.319,1.003,1.324,.749,.047,glassC,q(-.295),glass);
    bx(0,1.317,-1.585,1.30,.59,.024,glassC,unitQ,glass);
    bx(0,1.673,1.002,1.35,.048,.226,body);
    bx(0,.919,1.4,1.39,.096,.573,body,q(.075),alloy);
    bx(0,.428,1.617,1.409,.173,.145,body,unitQ,alloy);bx(0,.343,1.617,1.352,.056,.143,trim);
    bx(0,.45,-1.612,1.413,.183,.116,trim);
    bx(0,.691,1.644,.858,.282,.04,0x20292c);
    for(let j=0;j<4;j++)bx(0,.599+.063*j,1.669,.79,.022,.023,0x687277,unitQ,alloy);
    bx(0,.466,1.699,.356,.174,.04,0x2f3534);
    add(planeG,V(0,.466,1.723),[.299,.145,1],white,unitQ,plate);
    bx(0,.971,-1.65,1.282,.026,.021,chrome);
    add(planeG,V(0,.737,-1.655),[.314,.151,1],white,q(0,P),plate);
    bx(0,1.573,-1.605,.428,.036,.024,0x812e1d);
    for(const d of [-1,1]){
      bx(d*.666,1.285,1.014,.052,.78,.061,body,q(-.295),alloy);
      for(const [dz,len] of [[.407,.909],[-.489,.761],[-1.202,.512]]){
        bx(d*.688,1.303,dz,.027,.596,len,trim);
        bx(d*.705,1.303,dz,.011,.527,len-.045,glassC,unitQ,glass)
      }
      for(const dz of [-1.465,-.89,-.069,.962])bx(d*.711,.711,dz,.006,.45,.011,edge);
      for(const dz of [-.691,.129])bx(d*.723,.893,dz,.035,.028,.164,chrome,unitQ,alloy);
      bx(d*.712,.487,0,.023,.064,3.057,edge);
      bx(d*.744,1.039,.822,.108,.036,.071,trim);bx(d*.855,1.077,.841,.166,.121,.112,body,unitQ,alloy);
      bx(d*.855,1.077,.776,.137,.084,.012,glassC,unitQ,glass);
      for(const wheel of [1.037,-1.021]){
        cy(d*.676,.285,wheel,.285,.177,0x171b1f,q(0,0,H));
        cy(d*.773,.285,wheel,.182,.02,chrome,q(0,0,H),alloy);
        cy(d*.787,.285,wheel,.069,.027,0x656f6e,q(0,0,H),alloy);
        for(let l=0;l<7;l++){
          const a=l*TAU/7;
          cy(d*.785,.285+.122*Math.cos(a),wheel+.122*Math.sin(a),.029,.013,0x343b3e,q(0,0,H))
        }
        contact(d*.65,wheel,.527,.846,.014);
      }
      bx(d*.596,.879,-1.642,.123,.434,.054,0x8b3428);
      bx(d*.596,.829,-1.676,.116,.105,.024,0xc49155);
      bx(d*.527,.723,1.641,.312,.237,.072,trim);
      bx(d*.527,.731,1.682,.27,.165,.024,new T.Color(4.6,3.87,2.38),unitQ,unlit);
      bx(d*.643,.73,1.696,.036,.145,.015,new T.Color(1.72,.54,.11),unitQ,unlit);
      cy(d*.525,.735,1.709,.064,.019,new T.Color(8.5,7.2,4.66),q(H),unlit);
      const lamp=world(d*.525,.723,1.754);
      const spot=new T.SpotLight(0xffe5ae,31,18,.30,.82,2);
      spot.position.copy(lamp);spot.target.position.copy(world(d*.70,.032,7.03));
      group.add(spot);group.add(spot.target);
      bloom(lamp,0xffdb9e,1.09,.766,.48);bloom(lamp,0xffd289,2.1,.34,.22);
      bounce(lamp,0xffdc9e,2.78,4.65);
      rod(V(d*.096,1.032,1.115),V(d*.529,1.092,1.094),.011,trim);
    }
    for(const d of [-1.18,-.47,.25,.95,1.27])obstacle(world(0,0,d),.79);
    root=null;
  }
  kei();
  // Share one GPU geometry buffer and draw for every distinct material/shape pair.
  let tris=0,count=0;
  for(const {g,mat,items} of batches.values()){
    const m=new T.InstancedMesh(g,mat,items.length);
    m.name='Street / '+g.type+' • '+items.length;
    const c=new T.Color();
    items.forEach(([x,col],i)=>{m.setMatrixAt(i,x);m.setColorAt(i,col?.isColor?col:c.set(col))});
    m.instanceMatrix.needsUpdate=true;
    m.instanceColor.needsUpdate=true;
    m.castShadow=!mat.transparent&&mat!==unlit;
    m.receiveShadow=mat.isMeshStandardMaterial===true;
    m.computeBoundingSphere();
    group.add(m);
    tris+=(g.index?g.index.count:g.attributes.position.count)/3*items.length;count+=items.length;
  }
  group.userData.instanceCount=count;group.userData.nominalTriangles=tris;
  return group;
}
