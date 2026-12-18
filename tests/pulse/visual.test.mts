/**
 * Pulse visual gate — headless Chrome, six widths, DE and AR.
 *
 * Asserts the Step 1.7 contract of `.orchestrator/plans/feature-pulse-polish.md`:
 * no horizontal overflow, body font size scaling with the display, text
 * contrast (body >= 7:1, everything else >= 4.5:1, dark and light theme),
 * gradient card borders, reveal + pointer state classes, a tilt capped at
 * 5deg, the detail sticky bar, a static reduced-motion result, and screenshots
 * for review. Every expectation is derived from the plan, never from the
 * implementation values.
 */
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';

const WIDTHS=[360,768,1280,1920,2560,3840];
const LOCALES=['de','ar'];
/** Revision log item 8 measures the typography in every shipped language. */
const ALL_LOCALES=['de','ar','en'];
const SHOTS=join('artifacts','qa-reports','pulse-polish','screenshots');
/** Tilt cap from Step 1.2 (`max 5deg`). */
const TILT_CAP=5;

async function server(t:TestContext){
  const socket=createServer().listen(0,'127.0.0.1');
  await once(socket,'listening');
  const address=socket.address();
  assert.ok(address && typeof address==='object');
  const origin=`http://127.0.0.1:${address.port}`;
  socket.close();
  await once(socket,'close');
  const next=spawn(process.execPath,[createRequire(import.meta.url).resolve('next/dist/bin/next'),
    'start','-H','127.0.0.1','-p',String(address.port)],{stdio:'ignore'});
  const done=once(next,'exit');
  t.after(async()=>{if(next.exitCode===null) next.kill(); await done;});
  for(let n=0;n<80;n++){
    if(next.exitCode!==null) throw Error('Production Next exited');
    const res=await fetch(origin+'/robots.txt').catch(()=>undefined);
    if(res?.ok) return origin;
    await wait(125);
  }
  throw Error('Production Next not ready');
}

/**
 * Runs inside the page. `kind` selects the measurement; the return value is a
 * JSON string so it survives `Runtime.evaluate` with `returnByValue`.
 */
function probe(kind:string,arg:string){
  const de=document.documentElement;
  const root=document.getElementById('top') as HTMLElement;
  const px=(value:string)=>parseFloat(value)||0;
  const label=(el:Element)=>{
    const cls=typeof el.className==='string'?el.className.trim().split(/\s+/).filter(Boolean).slice(0,2).join('.'):'';
    return el.tagName.toLowerCase()+(cls?'.'+cls:'');
  };
  const shown=(el:Element)=>el.getClientRects().length>0 && getComputedStyle(el).visibility!=='hidden';
  const parse=(value:string)=>{
    const v=String(value||'').trim();
    let m=v.match(/^rgba?\(([^)]*)\)$/);
    if(m){
      const p=m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
      return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};
    }
    m=v.match(/^color\(srgb ([^)]*)\)$/);
    if(m){
      const p=m[1].split(/[\s/]+/).filter(Boolean).map(Number);
      return {r:p[0]*255,g:p[1]*255,b:p[2]*255,a:p.length>3?p[3]:1};
    }
    return null;
  };
  const over=(fg:{r:number;g:number;b:number;a:number},bg:{r:number;g:number;b:number;a:number})=>(
    {r:fg.r*fg.a+bg.r*(1-fg.a),g:fg.g*fg.a+bg.g*(1-fg.a),b:fg.b*fg.a+bg.b*(1-fg.a),a:1});
  const lum=(c:{r:number;g:number;b:number})=>{
    const f=(v:number)=>{const s=v/255;return s<=0.04045?s/12.92:Math.pow((s+0.055)/1.055,2.4);};
    return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b);
  };
  const ratio=(a:{r:number;g:number;b:number},b:{r:number;g:number;b:number})=>{
    const x=lum(a),y=lum(b);
    return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
  };
  /** Effective background: composite every ancestor layer, farthest first. */
  const backdrop=(el:Element)=>{
    const stack:{r:number;g:number;b:number;a:number}[]=[];
    let node:Element|null=el;
    while(node){
      const bg=parse(getComputedStyle(node).backgroundColor);
      if(bg&&bg.a>0){stack.push(bg);if(bg.a>=0.999)break;}
      node=node.parentElement;
    }
    let base={r:255,g:255,b:255,a:1};
    for(let i=stack.length-1;i>=0;i--) base=over(stack[i],base);
    return base;
  };
  const firstColor=(value:string)=>{
    const m=String(value).match(/rgba?\([^)]*\)|color\(srgb[^)]*\)/);
    return m?m[0]:'';
  };
  const texts=[...root.querySelectorAll('*')]
    .filter(el=>shown(el)&&[...el.childNodes].some(n=>n.nodeType===3&&(n.textContent||'').trim().length>0));

  if(kind==='layout'){
    const out={
      innerWidth:window.innerWidth,clientWidth:de.clientWidth,scrollWidth:de.scrollWidth,
      unit:px(getComputedStyle(root).fontSize),offenders:[] as string[],
      minText:{size:Infinity,at:''},minPara:{size:Infinity,at:''},
      textViolations:[] as {at:string;ratio:number;text:string}[],
      paraViolations:[] as {at:string;ratio:number;text:string}[],
      gradientText:[] as {at:string;stops:number;worst:number}[],
      frames:{count:0,broken:[] as {at:string;variant:string|null;problems:string[]}[]},
      cards:{count:0,broken:[] as {at:string;problems:string[]}[],fuels:[] as string[],accents:[] as string[]}
    };
    for(const el of [root,...root.querySelectorAll('*')]){
      if(!shown(el)) continue;
      const r=el.getBoundingClientRect();
      if(r.width>0&&(r.right>de.clientWidth+1||r.left<-1)&&out.offenders.length<6)
        out.offenders.push(`${label(el)} ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    for(const el of texts){
      const size=px(getComputedStyle(el).fontSize);
      if(size<out.minText.size) out.minText={size,at:`${label(el)} "${(el.textContent||'').trim().slice(0,32)}"`};
    }
    const paras=[...root.querySelectorAll('main p')].filter(shown);
    for(const el of paras){
      const size=px(getComputedStyle(el).fontSize);
      if(size<out.minPara.size) out.minPara={size,at:`${label(el)} "${(el.textContent||'').trim().slice(0,32)}"`};
    }
    for(const el of texts){
      const cs=getComputedStyle(el);
      const bg=backdrop(el);
      const color=parse(cs.color);
      if(cs.getPropertyValue('background-clip')==='text'){
        const stops=[...String(cs.backgroundImage).matchAll(/rgba?\([^)]*\)|color\(srgb[^)]*\)/g)]
          .map(m=>parse(m[0])).filter((c):c is {r:number;g:number;b:number;a:number}=>!!c&&c.a>0);
        const worst=stops.reduce((acc,c)=>Math.min(acc,ratio(c,bg)),Infinity);
        out.gradientText.push({at:label(el),stops:stops.length,worst:Number.isFinite(worst)?worst:0});
        continue;
      }
      if(!color||color.a===0) continue;
      const fg=color.a<1?over(color,bg):color;
      const value=ratio(fg,bg);
      const text=(el.textContent||'').trim().slice(0,32);
      if(value<4.5&&out.textViolations.length<8) out.textViolations.push({at:label(el),ratio:+value.toFixed(2),text});
      if(el.tagName==='P'&&el.closest('main')&&value<7&&out.paraViolations.length<8)
        out.paraViolations.push({at:label(el),ratio:+value.toFixed(2),text});
    }
    const frames=[...root.querySelectorAll('[data-frame]')].filter(shown);
    out.frames.count=frames.length;
    for(const frame of frames){
      const cs=getComputedStyle(frame);
      const parent=frame.parentElement;
      const insideCard=!!parent&&parent.matches('a[href^="/cars/"]');
      const image=String(cs.backgroundImage);
      const clip=cs.getPropertyValue('background-clip');
      const problems:string[]=[];
      if(!image.includes('gradient')) problems.push('no gradient background');
      if(!insideCard){
        if(px(cs.borderTopLeftRadius)===0) problems.push('no radius');
        if(cs.borderTopWidth!=='1px') problems.push(`border ${cs.borderTopWidth}`);
        if(!clip.includes('padding-box')||!clip.includes('border-box')) problems.push('no layered gradient border');
      }
      if(problems.length&&out.frames.broken.length<8)
        out.frames.broken.push({at:label(frame),variant:frame.getAttribute('data-frame'),problems});
    }
    const cards=[...root.querySelectorAll('main a[href^="/cars/"]')].filter(shown);
    out.cards.count=cards.length;
    for(const card of cards){
      const cs=getComputedStyle(card);
      const accent=getComputedStyle(card,'::before');
      const clip=cs.getPropertyValue('background-clip');
      const problems:string[]=[];
      if(cs.borderTopWidth!=='1px') problems.push(`border ${cs.borderTopWidth}`);
      if(!String(cs.backgroundImage).includes('gradient')) problems.push('no gradient background');
      if(!clip.includes('padding-box')||!clip.includes('border-box')) problems.push('no layered gradient border');
      if(px(cs.borderTopLeftRadius)===0) problems.push('no radius');
      if(px(accent.height)!==3) problems.push(`accent height ${accent.height}`);
      if(!String(accent.backgroundImage).includes('gradient')) problems.push('accent is not a gradient');
      if(problems.length&&out.cards.broken.length<8) out.cards.broken.push({at:label(card),problems});
    }
    out.cards.fuels=[...new Set(cards.map(card=>card.getAttribute('data-fuel')||''))];
    out.cards.accents=[...new Set(cards.map(card=>firstColor(getComputedStyle(card,'::before').backgroundImage)))];
    return JSON.stringify(out);
  }

  if(kind==='reveal'){
    const all=[...root.querySelectorAll('[data-reveal]')].filter(shown);
    const isHidden=(el:Element)=>{
      if(Number(getComputedStyle(el).opacity)<0.99) return true;
      if(el.getAttribute('data-reveal')==='mask'){
        const kid=el.firstElementChild;
        if(kid){
          const value=getComputedStyle(kid).getPropertyValue('translate');
          if(value&&value!=='none'){
            const parts=value.split(/\s+/);
            if(parseFloat(parts.length>1?parts[1]:parts[0])>1) return true;
          }
        }
      }
      return false;
    };
    const inView=(el:Element)=>{
      // Conservative: only elements that are clearly inside the viewport count,
      // so a reveal that is still below the observer's trigger line is not a finding.
      const r=el.getBoundingClientRect();
      if(r.height<=0) return false;
      const visible=Math.min(r.bottom,window.innerHeight*0.9)-Math.max(r.top,0);
      return visible/r.height>=0.1;
    };
    const hidden=all.filter(isHidden);
    return JSON.stringify({
      classes:root.classList.length,total:all.length,hidden:hidden.length,
      hiddenInView:hidden.filter(inView).length,
      belowFold:all.filter(el=>el.getBoundingClientRect().top>window.innerHeight).length,
      sample:hidden.filter(inView).slice(0,4).map(el=>{
        const r=el.getBoundingClientRect();
        return `${label(el)} top=${Math.round(r.top)} bottom=${Math.round(r.bottom)} h=${Math.round(r.height)} opacity=${getComputedStyle(el).opacity} classes=${[...el.classList].join('|')}`;
      })
    });
  }

  if(kind==='rect'){
    const el=root.querySelector('[data-qa="1"]');
    if(!el) return JSON.stringify({missing:true});
    const r=el.getBoundingClientRect();
    return JSON.stringify({left:r.left,top:r.top,width:r.width,height:r.height});
  }

  if(kind==='target'){
    const candidates=[...root.querySelectorAll('[data-frame="card"]')].filter(shown);
    for(const el of candidates){
      el.scrollIntoView({block:'center',behavior:'instant'});
      const r=el.getBoundingClientRect();
      if(r.top<0||r.bottom>window.innerHeight||r.width<160||r.height<160) continue;
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      if(!hit||hit.closest('[data-frame]')!==el) continue;
      el.setAttribute('data-qa','1');
      return JSON.stringify({ok:true,left:r.left,top:r.top,width:r.width,height:r.height,classes:[...el.classList]});
    }
    return JSON.stringify({ok:false,count:candidates.length});
  }

  if(kind==='classes'){
    const el=root.querySelector('[data-qa="1"]');
    return JSON.stringify({classes:el?[...el.classList]:[]});
  }

  if(kind==='tilt'){
    const el=root.querySelector('[data-qa="1"]') as HTMLElement|null;
    if(!el) return JSON.stringify({missing:true});
    const cs=getComputedStyle(el);
    const matrix=cs.transform;
    let rx=0,ry=0;
    if(matrix&&matrix.startsWith('matrix3d(')){
      const m=matrix.slice(9,-1).split(',').map(Number);
      rx=Math.asin(Math.max(-1,Math.min(1,m[6])))*180/Math.PI;
      ry=Math.atan2(m[8],m[0])*180/Math.PI;
    }
    const point=arg?(JSON.parse(arg) as {x:number;y:number}):null;
    const hit=point?document.elementFromPoint(point.x,point.y):null;
    return JSON.stringify({
      classes:[...el.classList],transform:matrix,rx,ry,
      spot:Number(getComputedStyle(el,'::after').opacity),
      hit:!!hit&&hit.closest('[data-qa="1"]')===el,
      px:el.style.getPropertyValue('--px'),par:el.style.getPropertyValue('--par')
    });
  }

  if(kind==='detail'){
    const main=root.querySelector('main') as HTMLElement;
    const bars=[...root.querySelectorAll('*')].filter(el=>
      getComputedStyle(el).position==='fixed'&&!!el.querySelector('a[href^="https://wa.me/"]'));
    const sticky=[...main.querySelectorAll('*')].filter(el=>getComputedStyle(el).position==='sticky');
    const header=root.querySelector('header') as HTMLElement;
    return JSON.stringify({
      innerHeight:window.innerHeight,
      headerBottom:header.getBoundingClientRect().bottom,
      bars:bars.map(el=>{
        const r=el.getBoundingClientRect();
        return {at:label(el),display:getComputedStyle(el).display,top:r.top,bottom:r.bottom,height:r.height,
          price:/\d/.test(el.textContent||''),link:!!el.querySelector('a[href^="https://wa.me/"]')};
      }),
      sticky:sticky.map(el=>{
        const r=el.getBoundingClientRect();
        return {at:label(el),top:r.top,bottom:r.bottom,offset:parseFloat(getComputedStyle(el).top)||0};
      })
    });
  }

  // kind === 'calm' — reduced motion must render the finished, static result.
  const all=[...root.querySelectorAll('[data-reveal]')].filter(shown);
  const notStatic=all.filter(el=>{
    const cs=getComputedStyle(el);
    if(Number(cs.opacity)<0.99) return true;
    const translate=cs.getPropertyValue('translate');
    if(translate&&translate!=='none'&&translate!=='0px') return true;
    if(el.getAttribute('data-reveal')==='mask'){
      const kid=el.firstElementChild;
      if(kid){
        const value=getComputedStyle(kid).getPropertyValue('translate');
        if(value&&value!=='none'){
          const parts=value.split(/\s+/);
          if(parseFloat(parts.length>1?parts[1]:parts[0])>1) return true;
        }
      }
    }
    return false;
  });
  const frames=[...root.querySelectorAll('[data-frame]')] as HTMLElement[];
  const bar=root.querySelector('[data-progress]') as HTMLElement|null;
  return JSON.stringify({
    total:all.length,notStatic:notStatic.length,sample:notStatic.slice(0,4).map(label),
    framesWithPar:frames.filter(f=>f.style.getPropertyValue('--par')!=='').length,
    hasBar:!!bar,barTransform:bar?getComputedStyle(bar).transform:'none'
  });
}

/**
 * Runs inside the page. Reports every word the browser broke across more than
 * one line box inside the four categories revision log item 8 names: headings,
 * stat-tile labels, fact labels and card titles. A break after a hyphen or a
 * slash is a legitimate word boundary, so such a token is measured part by
 * part; any other split is the defect the user saw ("Bestfor / m.",
 * "KILOMETERSTA / ND").
 */
function splitWords(){
  const root=document.getElementById('top') as HTMLElement;
  const shown=(el:Element)=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
  const label=(el:Element)=>{
    const cls=typeof el.className==='string'?el.className.trim().split(/\s+/).filter(Boolean).slice(0,2).join('.'):'';
    return el.tagName.toLowerCase()+(cls?'.'+cls:'');
  };
  const targets=new Map<Element,string>();
  const add=(el:Element|null,kind:string)=>{if(el&&!targets.has(el)) targets.set(el,kind);};
  for(const el of root.querySelectorAll('main a[href^="/cars/"] h2')) add(el,'card title');
  for(const el of root.querySelectorAll('main a[href^="/cars/"] dt')) add(el,'fact label');
  // The detail summary carries the stat tiles; the technical-data rows are
  // section rows with a leader line and are not part of this contract.
  for(const el of root.querySelectorAll('main dt'))
    if(!el.closest('a[href^="/cars/"]')&&!el.closest('section')) add(el,'stat-tile label');
  for(const el of root.querySelectorAll('h1,h2,h3')) add(el,'heading');

  const range=document.createRange();
  const lineCount=(node:Node,from:number,to:number)=>{
    range.setStart(node,from);
    range.setEnd(node,to);
    const bands:number[]=[];
    for(const rect of Array.from(range.getClientRects())){
      if(rect.width<=0||rect.height<=0) continue;
      if(!bands.some(top=>Math.abs(top-rect.top)<=1)) bands.push(rect.top);
    }
    return bands.length;
  };
  const splits:{kind:string;at:string;word:string;lines:number}[]=[];
  let words=0;
  for(const [el,kind] of targets){
    if(!shown(el)) continue;
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const text=node.textContent??'';
      for(const token of text.matchAll(/\S+/g)){
        const start=token.index??0;
        for(const part of token[0].matchAll(/[^-\u2010-\u2015\/]+/g)){
          const from=start+(part.index??0);
          words++;
          const lines=lineCount(node,from,from+part[0].length);
          if(lines>1&&splits.length<12) splits.push({kind,at:label(el),word:part[0],lines});
        }
      }
    }
  }
  return JSON.stringify({targets:targets.size,words,splits});
}

/**
 * Runs inside the page. Forces the hero/heading face and the body face to load
 * and reports which families the document really has loaded, so a face that is
 * declared but silently replaced by a system fallback cannot pass the gate.
 * The two measured nodes are tagged for `CSS.getPlatformFontsForNode`.
 */
async function renderedFaces(){
  const root=document.getElementById('top') as HTMLElement;
  const families=(value:string)=>String(value??'').split(',')
    .map(entry=>entry.trim().replace(/^["']|["']$/g,''))
    .filter(entry=>entry.length>0&&!/^(serif|sans-serif|monospace|system-ui|cursive|fantasy)$/i.test(entry));
  const shown=(el:Element)=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
  // The measured node must own the text: the detail title wraps it in span>bdi.
  const owner=(el:Element)=>{
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode())
      if((node.textContent??'').trim().length>0) return node.parentElement??el;
    return el;
  };
  const bodyFamily=families(getComputedStyle(root).fontFamily)[0]??'';
  const heading=root.querySelector('h1');
  const body=[...root.querySelectorAll('main p')]
    .find(el=>shown(el)&&(families(getComputedStyle(el).fontFamily)[0]??'')===bodyFamily)??null;
  const displayFamily=heading?(families(getComputedStyle(heading).fontFamily)[0]??''):'';
  const errors:string[]=[];
  // Every declared face is loaded explicitly, so a face that never arrives is a
  // defect and not a race with the swap period.
  const declared=[...new Set([
    ...families(heading?getComputedStyle(heading).fontFamily:''),
    ...families(getComputedStyle(root).fontFamily)
  ])];
  for(const family of declared){
    try{ await document.fonts.load(`16px "${family}"`); }
    catch(error){ errors.push(`the face "${family}" could not be loaded: ${String(error)}`); }
  }
  await document.fonts.ready;
  const loaded:string[]=[];
  document.fonts.forEach(face=>{if(face.status==='loaded') loaded.push(face.family.replace(/^["']|["']$/g,'').toLowerCase());});
  const display=heading?owner(heading):null;
  const bodyNode=body?owner(body):null;
  display?.setAttribute('data-qa-face','display');
  bodyNode?.setAttribute('data-qa-face','body');
  return JSON.stringify({
    hasHeading:!!heading,hasBody:!!body,displayFamily,bodyFamily,declared,
    headingText:(heading?.textContent??'').trim().slice(0,60),
    bodyText:(body?.textContent??'').trim().slice(0,60),
    loaded:[...new Set(loaded)],errors
  });
}

test('Pulse visual gate',{timeout:900000},async t=>{
  const origin=await server(t);
  mkdirSync(SHOTS,{recursive:true});
  const canonical=(path:string)=>{
    const [pathname,query]=path.split('?',2);
    const base=pathname.endsWith('/')?pathname:`${pathname}/`;
    return query===undefined?base:`${base}?${query}`;
  };
  const inventory=await (await fetch(origin+canonical('/cars'),{redirect:'manual'})).text();
  const detail=inventory.match(/href="(\/cars\/[^"]+)"/)?.[1];
  assert.ok(detail,'Live inventory must have a linked vehicle for this gate');
  const pages=[{slug:'home',path:'/'},{slug:'cars',path:'/cars'},{slug:'detail',path:detail}];

  const chrome=['C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(path=>existsSync(path));
  assert.ok(chrome,'headless Chrome is required for the visual gate');
  const profile=mkdtempSync(join(tmpdir(),'pulse-visual-'));
  const child=spawn(chrome,['--headless=new','--remote-debugging-port=0','--disable-background-networking',
    '--no-first-run','--no-default-browser-check','--hide-scrollbars',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    `--user-data-dir=${profile}`,'about:blank']);
  const done=once(child,'exit');
  t.after(async()=>{
    if(child.exitCode===null) child.kill();
    await done;
    rmSync(profile,{recursive:true,force:true,maxRetries:10});
  });
  const lines=createInterface({input:child.stderr});
  const endpoint=await new Promise<string>((resolve,reject)=>{
    lines.on('line',line=>{
      const url=line.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+)/);
      if(url) resolve(url[1].replace('ws:','http:'));
    });
    lines.on('close',()=>reject(Error('Chrome not ready')));
  });
  const targets=await (await fetch(endpoint+'/json/list')).json();
  const ws=new WebSocket(targets.find((p:{type:string})=>p.type==='page').webSocketDebuggerUrl);
  await once(ws,'open');
  t.after(()=>ws.close());
  let id=0;
  const errors:string[]=[];
  const external:string[]=[];
  ws.addEventListener('message',e=>{
    const {method,params}=JSON.parse(e.data);
    if(method==='Runtime.exceptionThrown') errors.push(params.exceptionDetails.text);
    if(method==='Runtime.consoleAPICalled'&&params.type==='error') errors.push('Console error');
    if(method==='Network.requestWillBeSent'&&/^https:/.test(params.request.url))
      external.push(new URL(params.request.url).hostname);
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function send(method:string,params:Record<string,unknown>={}):Promise<any>{
    const seq=++id;
    return new Promise((resolve,reject)=>{
      function receive(e:MessageEvent){
        const msg=JSON.parse(e.data);
        if(msg.id!==seq) return;
        ws.removeEventListener('message',receive);
        const error=msg.error?.message ?? msg.result?.exceptionDetails?.exception?.description;
        if(error) reject(Error(error)); else resolve(msg.result);
      }
      ws.addEventListener('message',receive);
      ws.send(JSON.stringify({id:seq,method,params}));
    });
  }
  const evaluate=async(expression:string)=>
    (await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value as string;
  const run=(kind:string,arg='')=>evaluate(`(${probe.toString()})(${JSON.stringify(kind)},${JSON.stringify(arg)})`);
  const measured=async(kind:string,arg='')=>JSON.parse(await run(kind,arg));
  const mouse=(x:number,y:number)=>send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none',buttons:0});
  const shots:string[]=[];
  async function shot(name:string){
    const res=await send('Page.captureScreenshot',{format:'jpeg',quality:75});
    const file=join(SHOTS,name);
    writeFileSync(file,Buffer.from(res.data,'base64'));
    shots.push(file.replace(/\\/g,'/'));
  }
  async function visit(path:string){
    const loaded=new Promise<void>(resolve=>{
      function receive(e:MessageEvent){
        if(JSON.parse(e.data).method!=='Page.loadEventFired') return;
        ws.removeEventListener('message',receive);
        resolve();
      }
      ws.addEventListener('message',receive);
    });
    await send('Page.navigate',{url:origin+canonical(path)});
    await loaded;
    await wait(700);
  }
  let injected:string|undefined;
  async function setLocale(locale:string){
    if(injected) await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:injected});
    const res=await send('Page.addScriptToEvaluateOnNewDocument',{
      source:`try{localStorage.setItem('autonova-lang',${JSON.stringify(locale)})}catch(e){}`
    });
    injected=res.identifier;
  }

  for(const domain of ['Runtime','Network','Page']) await send(domain+'.enable');
  await send('Network.setBlockedURLs',{urls:['https://*']});

  for(const width of WIDTHS){
    const mobile=width<=768;
    await send('Emulation.setDeviceMetricsOverride',{width,height:900,mobile,deviceScaleFactor:1});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    for(const locale of LOCALES){
      await setLocale(locale);
      for(const page of pages){
        await t.test(`${width}px ${locale} ${page.slug}`,async()=>{
          // Every finding is collected so one defect cannot hide the other checks.
          const problems:string[]=[];
          await visit(page.path);
          const m=await measured('layout');

          if(m.scrollWidth>m.clientWidth)
            problems.push(`horizontal overflow ${m.scrollWidth}>${m.clientWidth} ${JSON.stringify(m.offenders)}`);
          if(m.minText.size<0.82*m.unit-0.05)
            problems.push(`text below the .82u secondary floor: ${m.minText.size}px < ${(0.82*m.unit).toFixed(2)}px at ${m.minText.at}`);
          if(m.minPara.size<m.unit-0.05)
            problems.push(`body copy below 1u: ${m.minPara.size}px < ${m.unit}px at ${m.minPara.at}`);
          if(m.textViolations.length) problems.push(`text below 4.5:1: ${JSON.stringify(m.textViolations)}`);
          if(m.paraViolations.length) problems.push(`body copy below 7:1: ${JSON.stringify(m.paraViolations)}`);
          for(const g of m.gradientText as {at:string;stops:number;worst:number}[])
            if(g.stops===0||g.worst<4.5) problems.push(`gradient-filled text is not legible: ${JSON.stringify(g)}`);
          if(m.frames.count===0) problems.push('the page exposes no image frames');
          if(m.frames.broken.length) problems.push(`frames lost the card treatment: ${JSON.stringify(m.frames.broken)}`);
          if(page.slug==='cars'){
            if(m.cards.count===0) problems.push('the inventory renders no listing cards');
            if(m.cards.broken.length) problems.push(`listing cards lost the card treatment: ${JSON.stringify(m.cards.broken)}`);
            if(m.cards.fuels.length>1&&m.cards.accents.length<2)
              problems.push('the top accent line is not keyed to the fuel type');
          }

          await shot(`${page.slug}-${locale}-${width}.jpg`);

          const before=await measured('reveal');
          if(before.classes<2) problems.push('the motion engine did not mark the shell');
          if(before.total===0) problems.push('the page exposes no reveal targets');
          if(before.belowFold>0&&before.hidden===0) problems.push('below-the-fold reveals are not gated');
          // Walk the page: every reveal that enters the viewport must resolve.
          const total=Number(await evaluate('document.documentElement.scrollHeight'));
          const step=Math.max(240,Math.floor(Number(await evaluate('window.innerHeight'))*0.6));
          let stuck=0;
          let stuckSample:string[]=[];
          for(let y=0;y<=total;y+=step){
            await evaluate(`scrollTo({top:${y},behavior:'instant'})`);
            await wait(150);
            let state=await measured('reveal');
            for(let n=0;n<60&&state.hiddenInView>0;n++){
              await wait(150);
              state=await measured('reveal');
            }
            if(state.hiddenInView>stuck){stuck=state.hiddenInView;stuckSample=state.sample;}
          }
          if(stuck>0) problems.push(`reveals stay hidden inside the viewport: ${JSON.stringify(stuckSample)}`);

          if(page.slug==='detail'){
            await evaluate('scrollTo({top:0,behavior:"instant"})');
            await wait(300);
            const d=await measured('detail');
            if(d.bars.length!==1) problems.push(`expected exactly one fixed WhatsApp bar: ${JSON.stringify(d.bars)}`);
            else{
              const bar=d.bars[0];
              if(width<=900){
                if(bar.display==='none') problems.push('the mobile sticky bar is hidden');
                if(!(bar.height>0&&bar.top>=0&&bar.bottom<=d.innerHeight+1))
                  problems.push(`the sticky bar is not inside the viewport: ${JSON.stringify(bar)}`);
                if(!(bar.price&&bar.link)) problems.push('the sticky bar lost the price or WhatsApp');
              }else{
                if(bar.display!=='none') problems.push('the mobile sticky bar is visible on desktop');
                if(d.sticky.length===0) problems.push('the desktop summary column is not sticky');
                else{
                  const summary=d.sticky[0];
                  if(!(summary.offset>0)) problems.push('the sticky summary has no top offset');
                  if(summary.top<d.headerBottom-1)
                    problems.push(`the summary hides under the navbar: ${JSON.stringify(summary)} header ${d.headerBottom}`);
                }
              }
            }
          }

          if(!mobile){
            const target=await measured('target');
            // The detail viewer and its thumbnails deliberately keep the static
            // treatment, so a page without card frames is not a finding.
            if(!target.ok&&target.count>0) problems.push(`no hoverable card frame found: ${JSON.stringify(target)}`);
            if(target.ok){
              await wait(1200);
              const box=await measured('rect');
              const base=await measured('classes');
              const centre={x:box.left+box.width/2,y:box.top+box.height/2};
              await mouse(centre.x,centre.y);
              await wait(700);
              const hot=await measured('tilt',JSON.stringify(centre));
              if(hot.classes.filter((token:string)=>!base.classes.includes(token)).length===0)
                problems.push('the pointer did not add a state class to the hovered card');
              if(hot.spot<0.9) problems.push(`the pointer spotlight is not visible (opacity ${hot.spot})`);
              if(Math.abs(hot.rx)>TILT_CAP||Math.abs(hot.ry)>TILT_CAP)
                problems.push(`tilt exceeds ${TILT_CAP}deg at the centre: rx=${hot.rx} ry=${hot.ry}`);
              if(Math.abs(hot.rx)>=0.6||Math.abs(hot.ry)>=0.6)
                problems.push(`a centred pointer tilts the card: rx=${hot.rx} ry=${hot.ry}`);
              const edge={x:box.left+box.width*0.06,y:box.top+box.height*0.06};
              await mouse(edge.x,edge.y);
              await wait(700);
              const tilted=await measured('tilt',JSON.stringify(edge));
              if(!tilted.hit) problems.push('the pointer left the card while tilting');
              if(Math.max(Math.abs(tilted.rx),Math.abs(tilted.ry))<3.5)
                problems.push(`the card does not tilt towards the pointer: rx=${tilted.rx} ry=${tilted.ry}`);
              if(Math.abs(tilted.rx)>TILT_CAP||Math.abs(tilted.ry)>TILT_CAP)
                problems.push(`tilt exceeds ${TILT_CAP}deg at the edge: rx=${tilted.rx} ry=${tilted.ry}`);
              await mouse(2,2);
              await wait(700);
              const cold=await measured('tilt',JSON.stringify({x:2,y:2}));
              const left=cold.classes.filter((token:string)=>!base.classes.includes(token));
              if(left.length) problems.push(`the pointer state class was not released: ${JSON.stringify(left)}`);
              if(cold.spot>0.1) problems.push(`the spotlight did not fade out (opacity ${cold.spot})`);
            }
          }

          assert.deepEqual(problems,[],`${width}px ${locale} ${page.slug}`);
        });
      }
    }
  }

  await t.test('light theme contrast',async()=>{
    const problems:string[]=[];
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,mobile:false,deviceScaleFactor:1});
    for(const locale of LOCALES){
      await setLocale(locale);
      for(const page of pages){
        await visit(page.path);
        await evaluate(`document.documentElement.setAttribute('data-theme','light')`);
        await wait(300);
        const m=await measured('layout');
        if(m.textViolations.length) problems.push(`${locale} ${page.slug}: ${JSON.stringify(m.textViolations)}`);
        if(m.paraViolations.length) problems.push(`${locale} ${page.slug}: ${JSON.stringify(m.paraViolations)}`);
        await evaluate(`document.documentElement.removeAttribute('data-theme')`);
      }
    }
    assert.deepEqual(problems,[],'light theme contrast');
  });

  await t.test('no word is split across lines and the display and body faces render',async()=>{
    const problems:string[]=[];
    await send('DOM.enable');
    // The language is applied by the client after hydration, so the page is
    // measured only once the shell really reports the requested locale.
    const open=async(path:string,locale:string)=>{
      const loaded=new Promise<void>(resolve=>{
        function receive(e:MessageEvent){
          if(JSON.parse(e.data).method!=='Page.loadEventFired') return;
          ws.removeEventListener('message',receive);
          resolve();
        }
        ws.addEventListener('message',receive);
      });
      await send('Page.navigate',{url:origin+canonical(path)});
      await loaded;
      for(let n=0;n<40;n++){
        const lang=await evaluate(`(document.getElementById('top')||{getAttribute:()=>''}).getAttribute('lang')||''`);
        if(lang===locale) break;
        await wait(100);
      }
      await wait(120);
    };
    // A face that is declared but not used still reports a family here, so the
    // regression the user saw (Arial standing in for the repo fonts) is caught
    // by the rendered platform fonts, not by the stylesheet alone.
    const systemFont=/^(arial|calibri|consolas|courier new|georgia|helvetica|segoe ui|tahoma|times new roman|verdana)$/i;
    for(const width of WIDTHS){
      await send('Emulation.setDeviceMetricsOverride',{width,height:900,mobile:width<=768,deviceScaleFactor:1});
      for(const locale of ALL_LOCALES){
        await setLocale(locale);
        for(const page of pages){
          const tag=`${width}px ${locale} ${page.slug}`;
          await open(page.path,locale);
          const w=JSON.parse(await evaluate(`(${splitWords.toString()})()`)) as
            {targets:number;words:number;splits:{kind:string;at:string;word:string;lines:number}[]};
          if(w.words===0) problems.push(`${tag}: no heading, label or card title was measured`);
          if(w.splits.length) problems.push(`${tag}: words broken across lines ${JSON.stringify(w.splits)}`);

          const f=JSON.parse(await evaluate(`(${renderedFaces.toString()})()`)) as
            {hasHeading:boolean;hasBody:boolean;displayFamily:string;bodyFamily:string;
             headingText:string;bodyText:string;loaded:string[];errors:string[]};
          if(!f.hasHeading) problems.push(`${tag}: the page exposes no h1`);
          if(!f.hasBody) problems.push(`${tag}: no body copy inherits the shell face`);
          for(const error of f.errors) problems.push(`${tag}: ${error}`);
          if(f.hasHeading&&!f.loaded.includes(f.displayFamily.toLowerCase()))
            problems.push(`${tag}: the heading face "${f.displayFamily}" is not loaded (${JSON.stringify(f.loaded)})`);
          if(f.hasBody&&!f.loaded.includes(f.bodyFamily.toLowerCase()))
            problems.push(`${tag}: the body face "${f.bodyFamily}" is not loaded (${JSON.stringify(f.loaded)})`);

          await send('CSS.enable');
          const doc=await send('DOM.getDocument',{depth:0});
          const facesOf=async(which:string)=>{
            const {nodeId}=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:`[data-qa-face="${which}"]`});
            if(!nodeId) return null;
            const {fonts}=await send('CSS.getPlatformFontsForNode',{nodeId});
            return fonts as {familyName:string;isCustomFont:boolean;glyphCount:number}[];
          };
          // Step 1.1 and the revision log: Playfair Display is the deliberate
          // hero/heading face, Manrope the body face, Noto Sans Arabic the
          // Arabic face.
          const expectDisplay=locale==='ar'?/noto|manrope/i:/playfair/i;
          const expectBody=locale==='ar'?/noto|manrope/i:/manrope/i;
          for(const [which,expect] of [['display',expectDisplay],['body',expectBody]] as const){
            const fonts=await facesOf(which);
            if(!fonts||fonts.length===0){problems.push(`${tag}: the ${which} node renders no text`);continue;}
            if(!fonts.some(font=>expect.test(font.familyName)))
              problems.push(`${tag}: the ${which} text does not render in ${expect} ${JSON.stringify(fonts)}`);
            const fallback=fonts.filter(font=>systemFont.test(font.familyName));
            if(fallback.length)
              problems.push(`${tag}: the ${which} text falls back to a system font ${JSON.stringify(fallback)}`);
          }
        }
      }
    }
    assert.deepEqual(problems,[],'word splits and rendered faces');
  });

  await t.test('reduced motion renders the static result',async()=>{
    const problems:string[]=[];
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,mobile:false,deviceScaleFactor:1});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await setLocale('de');
    for(const page of pages){
      await visit(page.path);
      const m=await measured('calm');
      if(m.notStatic>0) problems.push(`${page.slug}: reveals are not static ${JSON.stringify(m.sample)}`);
      if(m.framesWithPar>0) problems.push(`${page.slug}: ${m.framesWithPar} frames still carry parallax`);
      if(!m.hasBar) problems.push(`${page.slug}: the progress bar is missing`);
      if(m.barTransform!=='none') problems.push(`${page.slug}: the progress bar is animated (${m.barTransform})`);
      const target=await measured('target');
      if(target.ok){
        await wait(400);
        const base=await measured('classes');
        const centre={x:target.left+target.width/2,y:target.top+target.height/2};
        await mouse(centre.x,centre.y);
        await wait(500);
        const hot=await measured('tilt',JSON.stringify(centre));
        if(hot.transform!=='none') problems.push(`${page.slug}: reduced motion still tilts (${hot.transform})`);
        const added=hot.classes.filter((token:string)=>!base.classes.includes(token));
        if(added.length) problems.push(`${page.slug}: reduced motion added pointer state ${JSON.stringify(added)}`);
      }
    }
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    assert.deepEqual(problems,[],'reduced motion');
  });

  await t.test('no external requests and no runtime errors',async()=>{
    assert.deepEqual([...new Set(external)],[],'the Pulse shell must not call external hosts');
    assert.deepEqual(errors.slice(0,5),[],'the Pulse shell must not log console errors');
  });

  console.log(`screenshots: ${shots.length} files under ${SHOTS.replace(/\\/g,'/')}`);
});
