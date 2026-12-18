import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';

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

function schemas(html:string){
  return [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map(match=>JSON.parse(match[1]));
}

test('Pulse production', {timeout:110000}, async t=>{
  const origin=await server(t);
  // next.config.ts sets trailingSlash:true — a page route answers 200 only on
  // its canonical slash form, the slash-less form is a 308. Probing it with
  // redirect:'manual' would assert on a redirect, not on the page, so every
  // page request is made against the canonical path (query preserved). File
  // routes (robots.txt, sitemap.xml) are never rewritten and keep their literal
  // path.
  const page=(path:string)=>{
    const [pathname,query]=path.split('?',2);
    const canonical=pathname.endsWith('/')?pathname:`${pathname}/`;
    return query===undefined?canonical:`${canonical}?${query}`;
  };
  const get=(path:string)=>fetch(origin+path,{redirect:'manual',signal:AbortSignal.timeout(10000)});
  const getPage=(path:string)=>get(page(path));
  const list=await getPage('/cars');
  assert.equal(list.status,200);
  const links=await list.text();
  const detail=links.match(/href="(\/cars\/[^"]+)"/)?.[1];
  assert.ok(detail,'Live inventory must have a linked vehicle for this gate');
  for(const path of ['/','/cars',detail]){
    await t.test(`German SSR ${path}`,async()=>{
      const res=await getPage(path);
      assert.equal(res.status,200);
      const html=await res.text();
      const markup=html.replace(/<script\b[\s\S]*?<\/script>/g,'');
      for(const re of [/<html lang="de" dir="ltr"/,/<title>[^<]+/,/name="description" content="[^"]+/,
        /property="og:title"/,/href="\/#services"/,/href="\/#about"/,/href="\/#contact"/,
        /href="\/impressum\/"/,/href="\/datenschutz\/"/]) assert.ok(re.test(markup),String(re));
      for(const tag of ['h1','main']) assert.equal(markup.match(new RegExp(`<${tag}\\b`,'g'))?.length,1,tag);
      assert.ok(!/<iframe|googletagmanager\.com|rel="preconnect"[^>]*google/.test(html));
      const types=schemas(html).flatMap(s=>s['@type']);
      assert.ok(types.includes('AutoDealer') && types.includes('AutoRepair'));
      if(path==='/'){
        assert.equal(markup.match(/<article\b/g)?.length,6);
        assert.ok(markup.includes('Leerer Landstraße'));
        assert.ok(!/href="\/cars\/[^"]+"/.test(markup),'home must not link vehicle detail pages');
      }else{
        assert.ok(res.headers.get('cache-control')?.includes('no-store'));
        assert.ok(markup.includes('€'));
      }
      if(path===detail){
        const car=schemas(html).find(s=>s['@type']==='Car');
        assert.ok(types.includes('BreadcrumbList') && car);
        assert.equal(car.offers['@type'],'Offer');
        assert.equal(car.offers.priceCurrency,'EUR');
        assert.equal(page(new URL(car.url).pathname),page(detail));
        assert.ok(car.image[0].includes('/uploads/cars/'));
        assert.ok(markup.includes(new URL(car.image[0]).pathname));
        assert.ok(markup.includes(String(car.offers.price).split('.')[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')) ||
          markup.includes(String(car.offers.price).split('.')[0]));
      }
    });
  }
  await t.test('missing detail is a real 404',async()=>{
    const res=await getPage('/cars/__missing-pulse__');
    assert.equal(res.status,404);
    assert.ok(!schemas(await res.text()).some(s=>s['@type']==='Car'));
  });
  await t.test('private login',async()=>{
    const res=await getPage('/admin/login');
    assert.equal(res.status,200);
    for(const token of ['private','no-store']) assert.ok(res.headers.get('cache-control')?.includes(token));
    assert.ok(/name="robots" content="noindex/.test(await res.text()));
  });
  await t.test('robots and every sitemap canonical',async()=>{
    const robots=await (await get('/robots.txt')).text();
    assert.doesNotMatch(robots,/Disallow:\s*\/(?:$|_next|.*\.(?:css|js|woff))/im);
    const sitemap=await (await get('/sitemap.xml')).text();
    const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]));
    assert.ok(urls.some(url=>page(url.pathname)===page(detail)));
    const bad:string[]=[];
    for(const url of urls){
      const res=await getPage(url.pathname);
      const html=await res.text();
      const canonical=[...html.matchAll(/rel="canonical" href="([^"]+)"/g)];
      if(res.status!==200 || canonical.length!==1 || new URL(canonical[0][1]).href!==url.href)
        bad.push(`${url.pathname} -> ${res.status} canonical[${canonical.length}] ${canonical[0]?.[1] ?? 'none'}`);
      assert.ok(!/hreflang=/i.test(html),'Single URL locale strategy changed; verify reciprocal alternates');
    }
    assert.deepEqual(bad,[]);
  });

  const chrome=['C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(path=>existsSync(path));
  assert.ok(chrome);
  const profile=mkdtempSync(join(tmpdir(),'pulse-live-'));
  const child=spawn(chrome,['--headless=new','--remote-debugging-port=0','--disable-background-networking',
    '--no-first-run','--no-default-browser-check','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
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
  const pages=await (await fetch(endpoint+'/json/list')).json();
  const ws=new WebSocket(pages.find((p:{type:string})=>p.type==='page').webSocketDebuggerUrl);
  await once(ws,'open');
  t.after(()=>ws.close());
  let id=0;
  const errors:string[]=[];
  const external:string[]=[];
  ws.addEventListener('message',e=>{
    const {method,params}=JSON.parse(e.data);
    if(method==='Runtime.exceptionThrown') errors.push(params.exceptionDetails.text);
    if(method==='Runtime.consoleAPICalled' && params.type==='error') errors.push('Console error');
    if(method==='Network.requestWillBeSent' && /^https:/.test(params.request.url))
      external.push(new URL(params.request.url).hostname);
  });
  function send(method:string,params={}){
    const seq=++id;
    return new Promise<unknown>((resolve,reject)=>{
      function receive(e:MessageEvent){
        const msg=JSON.parse(e.data);
        if(msg.id!==seq) return;
        ws.removeEventListener('message',receive);
        const error=msg.error?.message ?? msg.result?.exceptionDetails?.exception?.description;
        if(error) reject(Error(error)); else resolve(msg.result?.result?.value);
      }
      ws.addEventListener('message',receive);
      ws.send(JSON.stringify({id:seq,method,params}));
    });
  }
  const evaluate=(expression:string)=>send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  async function visit(path:string){
    const loaded=new Promise<void>(resolve=>{
      function receive(e:MessageEvent){
        if(JSON.parse(e.data).method!=='Page.loadEventFired') return;
        ws.removeEventListener('message',receive);
        resolve();
      }
      ws.addEventListener('message',receive);
    });
    await send('Page.navigate',{url:origin+page(path)});
    await loaded;
    await wait(500);
  }
  for(const domain of ['Runtime','Network','Page']) await send(domain+'.enable');
  await send('Network.setBlockedURLs',{urls:['https://*']});
  for(const width of [1440,360]){
    const mobile=width===360;
    await send('Emulation.setDeviceMetricsOverride',{width,height:800,mobile,deviceScaleFactor:1});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:mobile?'reduce':'no-preference'}]});
    for(const path of ['/','/cars',detail]){
      await t.test(`${width}px ${path}`,async()=>{
        await visit(path);
        console.log(await evaluate(`(${exercise.toString()})(${mobile},${JSON.stringify(path)})`));
        await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
        await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
        await wait(100);
        assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),0);
        assert.deepEqual(external,[]);
        assert.deepEqual(errors,[]);
      });
    }
  }
  await t.test('blocked storage, invalid locale, independent map and accepted visits',async()=>{
    await evaluate(`localStorage.clear(); localStorage.setItem('autonova-lang','invalid')`);
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.search==='?blocked')Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}})`});
    await visit('/?blocked');
    assert.equal(await evaluate('document.documentElement.lang'),'de');
    await visit('/');
    assert.equal(await evaluate('document.documentElement.lang'),'de');
    assert.deepEqual(external,[]);
    await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Akzeptieren').click()`);
    for(const path of ['/','/cars']){
      if(path!=='/') await visit(path);
      await wait(700);
      assert.equal(await evaluate(`document.querySelectorAll('script[src*="googletagmanager.com"]').length`),1);
      assert.equal(await evaluate('document.querySelectorAll("iframe").length'),0);
    }
    await visit('/');
    await evaluate(`[...document.querySelectorAll('#contact button')].find(b=>b.textContent.includes('Google Maps')).click()`);
    await wait(150);
    assert.equal(await evaluate(`document.querySelectorAll('iframe[src*="google.com/maps"]').length`),1);
    assert.deepEqual(errors,[]);
  });
});

async function exercise(mobile:boolean,path:string){
  function check(value:unknown,label:string){if(!value) throw Error(label);}
  const el=(selector:string)=>{
    const node=document.querySelector<HTMLElement>(selector);
    if(!node) throw Error('Missing '+selector);
    return node;
  };
  const settle=()=>new Promise(resolve=>setTimeout(resolve,150));
  const root=document.documentElement;
  const header=el('header');
  // Step 1.1 replaced the opaque `rgb(16, 40, 63)` navbar fill with a
  // translucent raised bar carrying a blur and a hairline bottom border.
  const bar=getComputedStyle(header);
  const fill=bar.backgroundColor.match(/[\d.]+/g)?.map(Number)??[];
  const opacity=fill.length>3?fill[3]:1;
  check(opacity<1&&opacity>=0.5,'translucent nav fill '+bar.backgroundColor);
  check(bar.getPropertyValue('backdrop-filter').includes('blur('),'nav blur');
  check(bar.borderBottomWidth==='1px','nav hairline border');
  check(getComputedStyle(header.parentElement!).backgroundColor==='rgb(22, 50, 79)','shell surface');
  check(!document.querySelector('iframe,script[src*="googletagmanager"]'),'early consent');
  if(!mobile && path==='/'){
    check(root.lang==='de','German default');
    [...document.querySelectorAll('button')].find(b=>b.textContent==='Ablehnen')!.click();
    await settle();
  }
  check(localStorage.getItem('autonova-cookie-consent')==='declined','decline');
  if(path!=='/') check(root.lang===(mobile?'ar':'de'),'remembered locale');
  for(const lang of mobile?['de','en','ar']:['ar','en','de']){
    const select=document.querySelector<HTMLSelectElement>('header select')!;
    select.value=lang;
    select.dispatchEvent(new Event('change',{bubbles:true}));
    await settle();
    check(root.lang===lang && root.dir===(lang==='ar'?'rtl':'ltr'),'locale '+lang);
    check(root.scrollWidth<=root.clientWidth,'overflow '+lang);
    check([...header.children].every(node=>{
      const r=node.getBoundingClientRect();
      return r.left>=-1 && r.right<=innerWidth+1;
    }),'nav clipping '+lang);
  }
  const photos=[...document.querySelectorAll<HTMLImageElement>('main img')];
  check(photos.length>0,'images');
  await Promise.all(photos.map(async img=>{
    img.loading='eager';
    await img.decode();
    check(img.naturalWidth>0 && (path==='/' || img.src.includes('/uploads/cars/')),'missing live photo '+img.getAttribute('src'));
  }));
  if(path==='/'){
    check(document.querySelectorAll('#services article img').length===6,'six service photos');
    check(document.querySelectorAll('#about figure img').length===4,'gallery photos');
    check(document.querySelectorAll('#contact img').length===1,'building photo');
    check(photos.length===11,'workshop photos');
    const canvas=document.querySelector('canvas')!;
    const frame=canvas.toDataURL();
    await settle();
    check((frame===canvas.toDataURL())===mobile,'motion preference');
    if(!mobile){
      el('button[aria-label="Animation pausieren"]').click();
      await settle();
      el('button[aria-label="Animation starten"]').click();
      await settle();
      const story=canvas.parentElement!.parentElement!;
      const headings=new Set<string>();
      for(const step of [0,1,2,3,4,0]){
        scrollTo({top:story.offsetTop+step*(story.offsetHeight-canvas.parentElement!.offsetHeight)/4,behavior:'instant'});
        await settle();
        headings.add(el('h1').innerText);
      }
      check(headings.size===5,'five story captions');
    }
    el('#services article button').click();
    await settle();
    check(document.activeElement===el('dialog[open] select'),'booking keyboard focus');
    el('dialog[open] button:last-child').click();
    await settle();
    el('dialog[open] a[href^="https://wa.me/"][href*="?text="]');
  }else if(path==='/cars'){
    const filters=[...document.querySelectorAll<HTMLSelectElement>('main select')];
    const counts=filters.map(f=>f.length-1);
    check(filters.length===3 && counts.every(n=>n>0),'available make/fuel/sort options: '+counts);
    filters[0].selectedIndex=1;
    filters[0].dispatchEvent(new Event('change',{bubbles:true}));
    await settle();
    const remaining=document.querySelectorAll('main a[href^="/cars/"]').length;
    check(remaining>0 && (counts[0]===1 || remaining<photos.length),'make filtering');
    el('main button').click();
    await settle();
    check(document.querySelectorAll('main a[href^="/cars/"]').length===photos.length,'reset');
    return `decoded ${photos.length} listings; filter choices ${counts}`;
  }else{
    el('main a[href^="https://wa.me/"]');
    el(mobile?'button[aria-label="ملء الشاشة"]':'button[aria-label="Vollbild"]').click();
    await settle();
    el('dialog[open]');
  }
  return `decoded ${photos.length} photos`;
}
