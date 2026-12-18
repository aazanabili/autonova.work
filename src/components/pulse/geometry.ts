export interface Point {
  x:number; y:number; z:number; color:number; light:number; face:number;
  phase:number; drift:number; dx:number; dy:number;
  wheel:number[]; oil:number[]; star:number[];
}
export function geometry(compact:boolean) {
  let seed = 409;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const {sin, cos, abs, sqrt, PI, exp} = Math;
  const tau = PI * 2;
  const points:Point[] = [];
  const density = compact ? .54 : 1;
  function sample(count:number, fn:(t:number,v:number,w:number)=>void) {
    const n = Math.ceil(count * density);
    for (let i = 0; i < n; i++) fn((i + random()) / n, random(), random());
  }
  // Facing groups keep wheels and fascia from shining through the cabin.
  function dot(x:number,y:number,z:number,color=0,light=1,face=0) {
    points.push({x,y:y-.69,z,color,light:light*(.42+random()**3*1.35),face,
      phase:random()*tau,drift:random(),dx:0,dy:0,wheel:[],oil:[],star:[]});
  }
  const bulge = (x:number) => exp(-((abs(x)-1.44)**2)/.26);
  const width = (x:number) => .914+.074*bulge(x)-.13*(abs(x)/2.35)**8;
  const belt = (x:number) => .86+.051*x+.067*bulge(x)-.096*(abs(x)/2.35)**6;
  const arch = (x:number) => .413+sqrt(Math.max(0,.468**2-(abs(x)-1.44)**2));
  const bottom = (x:number) => abs(abs(x)-1.44)<.468 ? arch(x) : .137+.05*(x/2.35)**4;
  const hood = (x:number,u:number) => belt(x)+.045*(1-u*u)+bulge(x)*.074*exp(-((abs(u)-.8)**2)*50);
  const nose = (u:number) => -2.36+.254*u*u;
  const rear = (u:number) => 2.32-.152*u*u;
  const glass = (x:number) => Math.max(0,1-((x-.365)/(x<.365?1.365:1.55))**2)**1.35;
  const top = (x:number) => .866+.049*x+.513*glass(x);
  const topWidth = (x:number) => .868-.21*glass(x);
  function deck(x:number,u:number,brightness:number) {
    dot(x,hood(x,u),width(x)*u,1,brightness);
  }
  sample(5600,(t,v)=>{
    const u = 2*v-1, x = nose(u)+(rear(u)-nose(u))*t;
    if(x < -1 || x > 1.91 || abs(u)>.93) deck(x,u,.55+.55*abs(u));
  });
  sample(3400,(t,v)=>{
    const x = t*2.915-1, u = 2*v-1;
    const roof = x>-.17 && x<.98;
    dot(x,top(x)+.043*(1-u*u),topWidth(x)*u,roof?2:0,roof?.92:.33);
  });
  for(const x of [-.99,-.17,.98,1.9]) {
    sample(155,t=>dot(x,top(x)+.043*(1-(2*t-1)**2),topWidth(x)*(2*t-1),2,1.38));
  }
  function side(x:number,f:number,s:number,color:number,light:number) {
    const y = bottom(x)+(belt(x)-bottom(x))*f;
    dot(x,y,s*(width(x)-.052*(1-f)**2+.017*sin(f*9)),color,light,s);
  }
  function flank(s:number) {
    sample(4900,(t,v)=>side(-2.106+t*4.274,v,s,0,.62+.6*v));
    for(const f of [0,.09,.83,1]) {
      sample(640,t=>side(-2.106+t*4.274,f,s,f===1?2:1,1.42));
    }
    sample(570,(t,v)=>{
      const x = -1+2.915*t;
      dot(x,top(x),s*topWidth(x),2,1.95);
      dot(x,belt(x)+.029,s*.873,1,1.48,s);
      dot(x,belt(x)+(top(x)-belt(x))*v,s*(.873*(1-v)+v*topWidth(x)),0,.28,s);
    });
    sample(180,t=>{
      const x=.56+.12*t;
      dot(x,belt(x)+(top(x)-belt(x))*t,s*(.873-.202*t),1,1,s);
      side(.85+.07*sin(PI*t),t,s,1,.85);
      side(-.82+.1*t,t,s,1,.76);
    });
    sample(95,t=>side(.49+.205*t,.71,s,2,1.25));
    sample(260,(t,v)=>dot(-.655+.119*cos(t*tau),.971+.048*sin(t*tau),s*(.87+.226*v),1,1.38,s));
    for(const u of [.55,.79]) sample(230,t=>deck(-2.22+1.23*t,s*(u+.09*t),1.68));
    for(const center of [-1.44,1.44]) {
      sample(460,t=>dot(center+.467*cos(PI*t),.413+.467*sin(PI*t),s*.993,2,1.6,s));
      function rim(a:number,r:number,c:number,l:number,z=.97) {
        dot(center+r*cos(a),.426+r*sin(a),s*z,c,l,s);
      }
      for(const r of [.068,.277,.311,.332,.421]) {
        sample(310,t=>rim(t*tau,r,r===.421?0:2,r===.421?1:1.82));
      }
      sample(900,(t,v)=>rim(t*tau,.332+v*.09,0,.43));
      sample(1150,(t,v,w)=>{
        const a = Math.floor(t*10)*tau/10;
        rim(a+v*.23+(w>.5?.072:0),.059+.232*v,2,1.45,.978);
        if(w<.18) rim(.22+t*.78,.21,3,1.62,.955);
      });
    }
  }
  for(const s of [-1,1]) flank(s);
  function front(u:number,y:number,c:number,l:number) { dot(nose(u)-.037*sin(y*9),y,u*.887,c,l,2); }
  sample(2600,(t,v)=>{
    const u=2*t-1, y=.165+v*(hood(nose(u),u)-.165);
    if(y>.544 || y<.22 || abs(u)>.59) front(u,y,0,.71);
    dot(rear(u),.19+.694*v,.87*u,0,.72,-2);
  });
  sample(800,t=>{
    const u=2*t-1;
    front(u,.162+.032*u*u,1,1.65);
    front(u,hood(nose(u),u),2,1.47);
    dot(rear(u),.755+.056*u*u,.88*u,4,2,-2);
  });
  for(let j=0;j<7;j++) sample(136,t=>front((t*2-1)*(.564-j*.018),.226+j*.049,1,j===6?1.58:.59));
  for(const s of [-1,1]) {
    sample(410,(t,v)=>{
      const u=.485+.49*t;
      front(s*u,.555+.112*t*t+v*.038,2,2.7);
      if(t<.28) front(s*u,.554-.31*t,1,1.91);
      if(t>.85) front(s*u,.493+.113*t,3,2.16);
      front(s*(.56-.106*t),.223+.295*t,2,1.25);
    });
  }
  // A sparse halo breaks up the brightest seams into individual floating grains.
  const shell=points.length;
  sample(5600,()=>{
    const p=points[Math.floor(random()*shell)];
    const spread=.016+.25*random()**3;
    dot(p.x+(random()-.5)*spread,p.y+.69+(random()-.5)*spread,
      p.z+(random()-.5)*spread,random()<.05?3:p.color,.8,p.face);
  });
  function wheel(p:Point) {
    let a=random()*tau, r=random(), z=random()-.5, c=0, l=.6;
    const kind=random();
    if(kind<.32) {
      r=1.42-.086*Math.abs(z);
      a=Math.floor(a*15)/15+.088*abs(z)+.014*random();
      l=.88+random();
    } else if(kind<.51) {
      r=1.03+r*.37;
      z=.49+.038*sin(PI*(r-1.03)/.37);
      l=.57;
    } else if(kind<.71) {
      r=[.173,.272,.91,.978,1.023,1.313][Math.floor(random()*6)]+.014*r;
      z=.528; c=2; l=1.52;
    } else if(kind<.94) {
      a=Math.floor(a*10/tau)*tau/10+.24*r+(random()<.5?1:-1)*(.105*r+.048*random());
      z=.49+.08*sin(r*PI); r=.232+.732*r; c=2; l=1.19;
    } else {
      r=.58+.23*r; z=.36; c=a<1?3:1; l=1.06;
    }
    p.wheel=[r*cos(a),r*sin(a),z,c,l];
  }
  for(const p of points) {
    wheel(p);
    const h=random(), a=random()*tau;
    const r=2.76*sqrt(h)*(1-h)**1.22;
    p.oil=[r*cos(a),3*h-1.36,r*sin(a),random()<.14?5:3,.38+1.54*abs(cos(a))**6];
    const radius=.28+random()**.59*1.1;
    p.star=[radius*cos(a),radius*sin(a),random()**6];
  }
  return points;
};
