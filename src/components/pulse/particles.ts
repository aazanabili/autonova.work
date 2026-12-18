import {geometry, type Point} from './geometry';

export function mountPulse(stage:HTMLElement, story:HTMLElement, paused:boolean, onFrame:(progress:number)=>void) {
  const element = stage.querySelector('canvas');
  if(!element) return;
  const canvas=element;
  const ctx=canvas.getContext('2d');
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 760px) and (orientation: portrait)");
  const points = geometry(mobile.matches || navigator.hardwareConcurrency <= 4);
  const pointer = {x:-999,y:-999,power:0};
  const {sin,cos,min,max,abs} = Math;
  const clamp = (x:number) => min(1,max(0,x));
  function ease(t:number) {
    const x = clamp(t);
    return x*x*(3-2*x);
  }
  const colors = ["#2776ff","#38c7ff","#daefff","#ff931b","#ff3f1c","#ffe6ad"];
  const buckets:number[][] = colors.flatMap(()=>Array.from({length:6},()=>[]));
  const glow = document.createElement("canvas");
  const haze = glow.getContext("2d");
  let w:number,h:number,ratio:number,visible=true,frame=0;
  function request() {
    if(visible && !document.hidden && !frame) frame=requestAnimationFrame(draw);
  }
  function resize() {
    w=stage.clientWidth;
    h=stage.clientHeight;
    ratio=min(devicePixelRatio,1.65,2048/w);
    canvas.width=w*ratio;
    canvas.height=h*ratio;
    glow.width=w/5;
    glow.height=h/5;
    ctx?.setTransform(ratio,0,0,ratio,0,0);
    request();
  }
  function disturb(p:Point,x:number,y:number) {
    const dx=x-pointer.x, dy=y-pointer.y;
    const range=min(145,w*.2);
    const force=pointer.power*max(0,1-(dx*dx+dy*dy)/(range*range))**3;
    p.dx+=(force*(dx-dy*.48+9*cos(p.phase))-p.dx)*.18;
    p.dy+=(force*(dy+dx*.48+9*sin(p.phase))-p.dy)*.18;
  }
  function paint(ctx:CanvasRenderingContext2D,haze:CanvasRenderingContext2D) {
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation="lighter";
    const size=min(1.35,max(.86,w/1180));
    for(let i=0;i<buckets.length;i++) {
      const bin=buckets[i], strength=i%6;
      ctx.fillStyle=colors[Math.floor(i/6)];
      ctx.globalAlpha=[.14,.28,.46,.64,.84,.99][strength];
      const d=size*(.81+strength*.185);
      for(let j=0;j<bin.length;j+=2) ctx.fillRect(bin[j],bin[j+1],d,d);
      bin.length=0;
    }
    haze.clearRect(0,0,glow.width,glow.height);
    haze.drawImage(canvas,0,0,glow.width,glow.height);
    ctx.globalAlpha=.64;
    ctx.drawImage(glow,0,0,w,h);
    ctx.globalAlpha=1;
  }
  function pose(progress:number,time:number) {
    const cross=ease((progress-.25)/.52);
    const oil=ease((progress-1.22)/.57);
    const wheel=ease((progress-2.21)/.57);
    const stars=ease((progress-3.18)/.72);
    const mirror=document.documentElement.dir==="rtl"?-1:1;
    const angle=.703+.112*sin(time*.78)+cross*1.68+oil*2.9;
    const turn=.41*sin(time*.7)+.33+(progress-3)*3;
    const spin=time*.32+progress*2;
    const sway=.048*sin(time*.86);
    const car=min(w*(mobile.matches?.179:.116),h*.271);
    const object=min(w*(mobile.matches?.212:.165),h*(mobile.matches?.122:.218));
    return {oil,wheel,stars,mirror,ca:cos(angle),sa:sin(angle),cw:cos(turn),sw:sin(turn),
      cr:cos(spin),sr:sin(spin),co:cos(time*.57),so:sin(time*.57),time,
      tilt:.19+sway+.17*sin(cross*Math.PI),scale:car+(object-car)*oil,
      x:w*(.5+(mobile.matches?0:mirror*(.185-.369*cross+.369*oil-.369*wheel))*(1-stars)),
      y:h*(mobile.matches?.346:.51)+sway*h*.22};
  }
  type Pose=ReturnType<typeof pose>;
  function facing(face:number,s:Pose) {
    if(!face) return 1;
    return clamp((abs(face)===1?s.ca*face:s.sa*face*.5)*6);
  }
  function project(p:Point,s:Pose) {
    const {oil,wheel}=s;
    let light=p.light*facing(p.face,s);
    if(!light && !oil) return;
    let x=p.x*s.ca+p.z*s.sa, z=p.z*s.ca-p.x*s.sa;
    let y=p.y-z*s.tilt, color=p.color;
    if(oil) {
      const [a,b,c,t,l]=p.oil;
      x+=(a*s.co+c*s.so-x)*oil;
      y+=(b-y)*oil;
      z+=(c*s.co-a*s.so-z)*oil;
      light+=(l*(.4+p.drift*.68)-light)*oil;
      if(oil>p.drift) color=t;
    }
    if(wheel) {
      const [a,b,c,t,l]=p.wheel;
      const radial=a*s.cr-b*s.sr;
      x+=(radial*s.cw+c*s.sw-x)*wheel;
      y+=(a*s.sr+b*s.cr-y)*wheel;
      z+=(c*s.cw-radial*s.sw-z)*wheel;
      light+=(l*p.light+.2-light)*wheel;
      if(wheel>p.drift) color=t;
    }
    const spread=(oil*(1-oil)+wheel*(1-wheel))*3.8*p.drift;
    const zoom=s.scale*9/(9-z);
    x=s.x+s.mirror*zoom*(x+spread*cos(p.phase));
    y=s.y-zoom*(y+spread*sin(p.phase));
    scatterAndQueue(p,s,x,y,z,light,color);
  }
  function scatterAndQueue(p:Point,s:Pose,x:number,y:number,z:number,light:number,color:number) {
    const stars=s.stars;
    if(stars) {
      const [a,b,l]=p.star;
      x+=(w*(.5+a+.02*sin(s.time+p.phase))-x)*stars;
      y+=(h*(.5+b+.022*cos(s.time+p.phase))-y)*stars;
      light+=(l*1.31-light)*stars;
      if(abs(x-w*.5)<w*.32 && abs(y-h*.5)<h*.26) light*=1-stars;
    }
    queuePoint(p,s,x,y,z,light,color);
  }
  function queuePoint(p:Point,s:Pose,x:number,y:number,z:number,light:number,color:number) {
    if(x<0 || x>w || y<0 || y>h) return;
    if(!still()) disturb(p,x,y);
    const flare=sin(p.phase+s.time*2.65);
    const level=light*(.88+.16*z)*(.94+.34*flare+(flare>.985?.9:0));
    if(level>.075) buckets[color*6+min(5,Math.floor(level*3))].push(x+p.dx,y+p.dy);
  }
  function canDraw() {
    return visible && !document.hidden && w && h && !story.hidden;
  }
  function draw(now:number) {
    frame=0;
    if(!canDraw()) return;

    const progress=4*clamp(-story.getBoundingClientRect().top/Math.max(1,story.offsetHeight-h));
    const step=still()?Math.round(progress):progress;
    onFrame(step);
    if(ctx && haze) {
      const state=pose(step,still()?0:now*.001);
      for(const point of points) project(point,state);
      paint(ctx,haze);
    }
    pointer.power*=.965;
    if(ctx && haze && !still()) request();
  }
  function still(){return paused || motion.matches;}
  function move(e:PointerEvent){
    if(still()) return;
    pointer.x=e.clientX;
    pointer.y=e.clientY-stage.getBoundingClientRect().top;
    pointer.power=3.1;
    request();
  }
  function reset(){
    for(const p of points) p.dx=p.dy=0;
    request();
  }
  function resume(){
    cancelAnimationFrame(frame);
    frame=0;
    request();
  }
  const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    resume();
  });
  observer?.observe(stage);
  stage.addEventListener('pointermove',move);
  motion.addEventListener('change',reset);
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('scroll',request,{passive:true});
  window.addEventListener('resize',resize);
  resize();
  return ()=>{
    cancelAnimationFrame(frame);
    observer?.disconnect();
    stage.removeEventListener('pointermove',move);
    motion.removeEventListener('change',reset);
    document.removeEventListener('visibilitychange',resume);
    window.removeEventListener('scroll',request);
    window.removeEventListener('resize',resize);
  };
}
