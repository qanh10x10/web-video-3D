// Ameagari cloud-volume baker. Standalone C++17, no source images.
// Build: c++ -O3 -fopenmp render-clouds.cpp -o /tmp/cloud && /tmp/cloud > /tmp/cloud.ppm
// Encode: convert /tmp/cloud.ppm -strip -depth 8 dist/render-cumulus.png
// 3D billows are a warped union of ellipsoids, eroded by layered value noise.
// March the medium from the eye, and evaluate sun extinction plus sky occlusion.
// RGB stores optical coverage, directional scattering and sky fill, not final color.
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <random>
using namespace std;
struct V {float x,y,z; V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};} V operator*(float s)const{return{x*s,y*s,z*s};}};
constexpr int W=3072,H=640,X=694,Y=161,Z=694;
constexpr float rad=6.2831853f, step=.4f;
constexpr int N=128;
float noiseLut[N*N*N];
vector<uint8_t> cloud(X*Y*Z);
vector<float> sdf(X*Y*Z,-80.f);
inline float sat(float a){return min(max(a,0.f),1.f);}
inline float mixf(float a,float b,float t){return a+(b-a)*t;}
inline float s(float a){return a*a*(3.f-2.f*a);}
inline float smooth(float a,float b,float v){return s(sat((v-a)/(b-a)));}
inline float n(int x,int y,int z){return noiseLut[(x&127)+N*((y&127)+N*(z&127))];}
inline float noise(float x,float y,float z){
  x+=640.f;y+=640.f;z+=640.f;
  int i=int(x),j=int(y),k=int(z);float a=s(x-i),b=s(y-j),c=s(z-k);
  return mixf(mixf(mixf(n(i,j,k),n(i+1,j,k),a),mixf(n(i,j+1,k),n(i+1,j+1,k),a),b),
              mixf(mixf(n(i,j,k+1),n(i+1,j,k+1),a),mixf(n(i,j+1,k+1),n(i+1,j+1,k+1),a),b),c);
}
inline int offset(int i,int j,int k){return (k*Y+j)*X+i;}
inline float rho(float x,float y,float z){
  float a=x/step+X/2,b=y/step,c=z/step+Z/2;int i=int(a),j=int(b),k=int(c);
  if(i<1||i>X-2||j<1||j>Y-2||k<1||k>Z-2)return 0;
  a-=i;b-=j;c-=k;
  const auto *q=cloud.data()+offset(i,j,k);
  constexpr int R=X*Y;
  return mixf(mixf(mixf(q[0],q[1],a),mixf(q[X],q[X+1],a),b),mixf(mixf(q[R],q[R+1],a),mixf(q[R+X],q[R+X+1],a),b),c)*.0039215686f;
}
static mt19937 rng(923);
float u(){return generate_canonical<float,20>(rng);}
void puff(float cx,float cy,float cz,float rx,float ry,float rz){
 float margin=4.f;
 for(int k=max(0,int((cz-rz-margin)/step)+Z/2);k<=min(Z-1,int((cz+rz+margin)/step)+Z/2);++k){
  float z=((k-Z/2)*step-cz)/rz;
  for(int j=max(0,int((cy-ry-margin)/step));j<=min(Y-1,int((cy+ry+margin)/step));++j){
   float y=(j*step-cy)/ry;
   for(int i=max(0,int((cx-rx-margin)/step)+X/2);i<=min(X-1,int((cx+rx+margin)/step)+X/2);++i){
    float x=((i-X/2)*step-cx)/rx;
    float d=(1.f-sqrtf(x*x+y*y+z*z))*min(rx,min(ry,rz));
    auto &v=sdf[offset(i,j,k)];float f=max(0.f,.63f-fabsf(d-v));v=max(v,d)+f*f/.63f*.25f;
   }
  }
 }
}
void billow(float cx,float cy,float cz,float r,float sy=1.f){
 puff(cx,cy,cz,r,r*sy,r*.9f);
 for(int i=0;i<19;i++){
  float a=u()*rad,h=u()*1.55f-.53f,R=r*(.21f+u()*.3f), dr=r*sqrt(max(0.f,1.f-h*h))*(.63f+u()*.3f);
  float x=cx+dr*cosf(a),y=cy+r*h*sy*.77f,z=cz+dr*sinf(a);
  puff(x,y,z,R,R*sy,R*.87f);
  for(int j=0;j<3;j++){float b=u()*rad,H=(u()-.2f)*.81f,t=R*(.23f+u()*.33f);puff(x+R*.75f*sinf(b),y+R*H*sy,z+R*.75f*cosf(b),t,t*sy,t);}
 }
}
int main(){
 for(auto &i:noiseLut)i=u()-.5f;
 // Banks and illuminated towers. The forward vista is intentionally asymmetric.
 for(int i=0;i<37;i++){
  float a=i*rad/37+.1f*u(),d=75+35*u();
  billow(sinf(a)*d,4+u()*6,-cosf(a)*d,8+u()*10,.26f+.36f*u());
 }
 for(int i=0;i<12;i++){
  float a=i*rad/12+.1f*u(),d=74+18*u();
  if(i==0||i==11||i==1)continue;
  float r=8+u()*9;billow(sinf(a)*d,9+u()*7,-cosf(a)*d,r,.7f);
  billow(sinf(a)*d+4,11+u()*13,-cosf(a)*d,r*.58f,.9f);
 }
 billow(-19,10,-85,14,.73f);billow(-17,18,-87,10,.92f);
 billow(-11,26,-91,8,.88f);billow(-17,31.5,-91,6,.81f);
 billow(-5,20,-91,6,.72f);billow(-24,21,-78,8,.88f);
 billow(-35,22,-84,7,.85f);billow(-46,15,-82,12,.57f);
 billow(7,12,-82,6,.84f);billow(18,17,-95,8,.82f);
 billow(28,15,-86,10,.68f);billow(29,23,-91,7,.85f);
 billow(47,17,-86,8,.73f);billow(53,21,-84,12,.9f);
 // Broken lower cloud streaks in front of the towers.
 for(int i=0;i<27;i++){
  float a=(u()-.5f)*1.9f,d=46+u()*25;
  puff(sinf(a)*d,3.f+u()*14.f,-cosf(a)*d,2.f+u()*8,.4f+u()*1.18f,2.1f+u()*3.4f);
 }
 #pragma omp parallel for schedule(dynamic)
 for(int k=0;k<Z;k++)for(int j=0;j<Y;j++)for(int i=0;i<X;i++){
  int p=offset(i,j,k);float d=sdf[p];
  if(d< -3.4f)continue;
  float x=(i-X/2)*step,y=j*step,z=(k-Z/2)*step;
  float w=noise(.155f*x,.176f*y,.137f*z);
  float f=noise(.286f*x+4,.371f*y+7,.348f*z+9);
  float g=noise(.72f*x+.8f*w,.66f*y,.62f*z);
  float h=noise(1.31f*x,1.27f*y,1.28f*z);
  d+=3.48f*w+2.61f*f+1.42f*g+.63f*h-.52f;
  float density=smooth(-.23f,2.24f,d)*smooth(.65f,2.55f,y);
  cloud[p]=(uint8_t)(255.f*density);
 }
 vector<uint8_t> pixels(W*H*3);
 #pragma omp parallel for schedule(dynamic)
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
  float yaw=((i+.5f)/W-.5f)*rad,el=((H-j-.5f)/H)*.93f-.025f;
  V v={sinf(yaw)*cosf(el),sinf(el),-cosf(yaw)*cosf(el)};
  V L={.565f,.374f,-.737f};
  float trans=1,sun=0,sky=0;
  for(float t=30.f;t<137.f&&trans>.003f;t+=.29f){
   V p=v*t;
   if(p.y>62)break;
   float d=rho(p.x,p.y,p.z);
   if(d<.001f)continue;
   float dn=noise(p.x*2.6f,p.y*2.7f,p.z*2.42f)*.29f+noise(p.x*5.3f,p.y*5.1f,p.z*5.2f)*.12f;
   d=sat(d+dn*min(1.f,10.f*d));
   if(d<.005f)continue;
   float tau=0, occ=0;
   float prev=0;
   for(float s:{.3f,.7f,1.24f,2.f,3.1f,4.6f,6.4f,8.8f,12.2f,16.5f,21.5f}){
    V l=p+L*s;
    tau+=rho(l.x,l.y,l.z)*(s-prev);
    if(s<10)occ+=rho(p.x-.1f*s,p.y+s,p.z-.16f*s)*(s-prev);
    prev=s;
   }
   float a=1-expf(-d*.79f*.29f);
   float h=smooth(2,25,p.y);
   sun+=trans*a*((.12f+.70f*expf(-.48f*tau)+.18f*expf(-.078f*tau))*(.48f+.52f*h));
   sky+=trans*a*(.11f+.58f*expf(-.51f*occ)+.29f*h);
   trans*=1-a;
  }
  int ix=3*(j*W+i);
  pixels[ix]=round(255*sat(1-trans));pixels[ix+1]=round(255*sat(sun));pixels[ix+2]=round(255*sat(sky));
 }
 printf("P6\n%d %d\n255\n",W,H);fwrite(pixels.data(),1,pixels.size(),stdout);
}
