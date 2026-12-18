import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

const preview = new URL("../../artifacts/previews/pulse/index.html", import.meta.url);

test("offline Pulse", {timeout: 60000}, async t => {
  const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    .find(path => existsSync(path));
  assert.ok(chrome, "Chrome required");
  const profile = mkdtempSync(join(tmpdir(), "pulse-test-"));
  const child = spawn(chrome, ["--headless=new", "--disable-background-networking",
    "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0",
    "--host-resolver-rules=MAP * ~NOTFOUND", `--user-data-dir=${profile}`, "about:blank"]);
  const exited = once(child, "exit");
  t.after(async () => {
    if (child.exitCode === null && !child.signalCode) child.kill();
    await exited;
    rmSync(profile, {recursive:true, force:true, maxRetries:10, retryDelay:100});
  });
  const lines = createInterface({input:child.stderr});
  const endpoint = await new Promise<string>((resolve, reject) => {
    lines.on("line", line => {
      const url = line.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+)/);
      if (url) resolve(url[1].replace("ws:", "http:"));
    });
    lines.on("close", () => reject(new Error("Chrome startup failed")));
  });
  const pages = await (await fetch(endpoint + "/json/list")).json();
  const ws = new WebSocket(pages.find((p: {type:string}) => p.type === "page").webSocketDebuggerUrl);
  await once(ws,"open");
  t.after(() => ws.close());
  let id = 0;
  const errors: string[] = [];
  ws.addEventListener("message", event => {
    const {method,params} = JSON.parse(event.data);
    if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.text);
    if (method === "Network.requestWillBeSent" && /^https?:/.test(params.request.url))
      errors.push("External request attempted");
  });
  function send(method:string, params = {}) {
    const request = ++id;
    return new Promise<void>((resolve,reject) => {
      function receive(event:MessageEvent) {
        const reply = JSON.parse(event.data);
        if (reply.id !== request) return;
        ws.removeEventListener("message",receive);
        const failure = reply.error?.message ?? reply.result?.exceptionDetails;
        if (failure) reject(new Error(failure.exception?.description ?? failure.text ?? failure));
        else resolve();
      }
      ws.addEventListener("message",receive);
      ws.send(JSON.stringify({id:request,method,params}));
    });
  }
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setBlockedURLs",{urls:["http://*","https://*"]});
  await send("Page.enable");
  for (const [width,height,mobile] of [[1440,900,false],[360,800,true]] as const) {
    await t.test(mobile ? "AR/EN/DE mobile reduced motion" : "AR/EN/DE desktop animated", async () => {
      await send("Emulation.setDeviceMetricsOverride",{width,height,mobile,deviceScaleFactor:1});
      await send("Emulation.setEmulatedMedia",{features:[
        {name:"prefers-reduced-motion",value:mobile?"reduce":"no-preference"}]});
      const ready = new Promise<void>(resolve => {
        function loaded(event:MessageEvent) {
          if (JSON.parse(event.data).method !== "Page.loadEventFired") return;
          ws.removeEventListener("message",loaded);
          resolve();
        }
        ws.addEventListener("message",loaded);
      });
      await send("Page.navigate",{url:preview.href+`?width=${width}#cars/audi-q3`});
      await ready;
      await send("Runtime.evaluate",{expression:`(${exercise.toString()})(${mobile})`,awaitPromise:true});
      assert.deepEqual(errors,[]);
    });
  }
});

async function exercise(mobile:boolean) {
  function check(condition:unknown, message:string) {
    if (!condition) throw Error(message);
  }
  const el = (selector:string) => {
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) throw Error(`Missing ${selector}`);
    return node;
  };
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const settle = async () => { await frame(); await frame(); };
  const root = document.documentElement;
  const field=(id:string)=>document.querySelector<HTMLSelectElement>("#"+id)!;
  function choose(id:string,value:string) {
    const input=field(id);
    input.value=value;
    check(input.value===value,`missing ${id}: ${value}`);
    input.dispatchEvent(new Event("change",{bubbles:true}));
  }
  async function navigate(hash:string, action:()=>void) {
    const changed=new Promise(resolve=>window.addEventListener("hashchange",resolve,{once:true}));
    action();
    await changed;
    await settle();
    check(location.hash===hash,`expected ${hash}, got ${location.hash}`);
  }
  const click=(selector:string)=>()=>el(selector).click();
  const q3="#cars/audi-q3";
  check(root.lang==="ar" && el("#cars h1").textContent==="Audi Q3" && el("#home").hidden,"direct detail");
  await navigate("#home",click(".brand"));
  check(!document.querySelector(".listing,.detail,[href^='#cars/'],[data-car]"),"no home inventory");
  await document.fonts.ready;
  await settle();
  check(root.lang==="ar" && root.dir==="rtl" && el("h1").innerText.includes("سيارتك"),"default Arabic");
  choose("language","en");
  check(root.lang==="en" && root.dir==="ltr" && el("h1").textContent.includes("shape"),"English switch");
  choose("language","de");
  await settle();
  check(root.lang==="de" && root.dir==="ltr" && el("h1").innerText.includes("Bestform"),"German switch");
  if (mobile) choose("language","ar");
  await document.fonts.ready;
  await settle();
  const canvas = document.querySelector("canvas")!;
  const context = canvas.getContext("2d")!;
  const {width:w,height:h} = canvas;
  const pixels = () => context.getImageData(0,0,w,h).data;
  function sample() {
    const image = pixels();
    let count=0, xSum=0, amber=0, outer=0;
    for(let i=0;i<image.length;i+=4) {
      if(image[i+3]<45) continue;
      const x=(i/4%w)/w;
      count++;
      xSum+=x;
      if(image[i]>image[i+2]+40) amber++;
      if(x<.15 || x>.85) outer++;
    }
    check(count>w*h*.0005,`empty scene: ${count}`);
    return {x:xSum/count,amber:amber/count,outer:outer/count};
  }
  const initial=sample();
  check(mobile ? Math.abs(initial.x-.5)<.15 : initial.x>.55,"car placement");
  check(initial.amber<.35,"cool car palette");
  const different = (a:Uint8ClampedArray,b:Uint8ClampedArray) => a.some((v,i)=>v!==b[i]);
  const idle=pixels();
  await settle();
  check(different(idle,pixels())!==mobile,"idle vs reduced motion");
  // Hold animation time constant so idle shimmer cannot pass the pointer assertion.
  const raf=window.requestAnimationFrame.bind(window);
  const time=performance.now();
  window.requestAnimationFrame=callback=>raf(()=>callback(time));
  await settle();
  const before=pixels();
  const x=Math.round(initial.x*w), y=Math.round(h*(mobile?.35:.51));
  canvas.dispatchEvent(new PointerEvent("pointermove",{clientX:x,clientY:y,bubbles:true}));
  await settle();
  const after=pixels();
  let near=0, far=0;
  for(let i=3;i<before.length;i+=4) {
    if(Math.abs(before[i]-after[i])<10) continue;
    if(Math.hypot((i>>2)%w-x,Math.floor(i/4/w)-y)<200) near++;
    else far++;
  }
  check(far===0 && (mobile ? near===0 : near>100),`pointer near=${near} far=${far}`);
  window.requestAnimationFrame=raf;
  const headings=mobile ? ["سيارتك","فحص","زيت","ثبات","متى"] : ["Bestform","Blick","Motoröl","Tour","Wann"];
  const distance=el("#home").offsetHeight-el(".stage").offsetHeight;
  for(const step of [0,1,2,3,4,2,0]) {
    scrollTo(0,distance*step/4);
    await settle();
    const scene=sample();
    const copy=el("#copy");
    check(copy.innerText.includes(headings[step]) && !copy.inert && Number(getComputedStyle(copy).opacity)>.9,`copy ${step}`);
    const box=copy.getBoundingClientRect();
    check(box.top>=el("header").getBoundingClientRect().bottom &&
      box.bottom<=el("#track").getBoundingClientRect().top && root.scrollWidth<=innerWidth,`layout ${step}`);
    if(!mobile && step!==4) check(step%2 ? scene.x<.45 : scene.x>.55,`side ${step}`);
    if(step===2) check(scene.amber>.4,"amber drop");
    if(step===3) check(scene.amber<.4,"wheel palette");
    if(step===4) check(scene.outer>.2 && Math.abs(box.left+box.width/2-innerWidth/2)<20,"scattered finale");
  }
  if(mobile) {
    el("#menu").click();
    check(el("#menu").getAttribute("aria-expanded")==="true" && el("nav").offsetHeight,"menu");
  }
  el('nav a[href="#services"]').click();
  await settle();
  check(location.hash==="#services" && document.querySelectorAll("#services article").length===6,"services");
  const photo=document.querySelector<HTMLImageElement>("#services img")!;
  async function photoState(visible:boolean) {
    const deadline=performance.now()+2000;
    while(photo.classList.contains("seen")!==visible && performance.now()<deadline) await frame();
    check(photo.classList.contains("seen")===visible,
      `photo visibility expected ${visible} at ${location.hash}, top=${photo.getBoundingClientRect().top}`);
  }
  await photo.decode();
  check(photo.naturalWidth,"service photo");
  await photoState(true);
  el('#services [data-book="3"]').click();
  const select=document.querySelector<HTMLSelectElement>("dialog[open] select")!;
  check(select.options.length===6 && select.value.includes(mobile?"الزيت":"Öl"),"service preselection");
  select.selectedIndex=1;
  el("#review").click();
  const handoff=new URL(el("dialog a").getAttribute("href")!);
  check(handoff.origin+handoff.pathname==="https://wa.me/491634054094" &&
    handoff.searchParams.get("text")?.includes(select.value),"deliberate WhatsApp review");
  el("dialog [data-book]").click();
  check(document.querySelector<HTMLSelectElement>("dialog select")?.value===select.value,"edit selection");
  el("#close").click();
  await navigate("#contact",click('nav a[href="#contact"]'));
  await photoState(false);
  check(el(".hours").innerText.includes("08:00 – 17:00") && el("address").innerText.includes("26605 Aurich"),"hours and address");
  for(const href of ["tel:+491634054094","mailto:Nova.i@gmx.de","https://wa.me/491634054094"])
    check(el(`#contact a[href="${href}"]`).innerText.length,"contact link");
  check(new URL(el('address a[href*="/maps/dir/"]').getAttribute("href")!).searchParams.get("destination")
    ==="Leerer Landstraße 105, 26605 Aurich","directions");
  check(!document.querySelector("iframe") && el("#load").innerText.includes("Google"),"map consent");
  el('footer a[href="#services"]').click();
  await settle();
  await photoState(true);
  const image=(selector:string)=>document.querySelector<HTMLImageElement>(selector)!;
  const cards=()=>Array.from(document.querySelectorAll<HTMLAnchorElement>(".listing"));
  const fits=()=>check(root.scrollWidth<=innerWidth,`overflow ${root.lang} ${location.hash}`);
  for(const [lang,saturday,review,cars,demo,empty,drive,tech,next] of [
    ["ar","السبت","مراجعة الطلب","السيارات","ليست عروض بيع","لا توجد نتائج","تجربة قيادة","البيانات الفنية","الصورة التالية"],
    ["de","Samstag","Anfrage prüfen","Fahrzeuge","keine Verkaufsangebote","Keine Treffer","Probe fahren","Technische Daten","Nächstes Bild"],
    ["en","Saturday","Review request","Cars","not for sale","No matches","test drive","Technical data","Next photo"]
  ]) {
    if(mobile) el("#menu").click();
    await navigate("#contact",click('nav a[href="#contact"]'));
    choose("language",lang);
    await document.fonts.ready;
    fits();
    check(root.lang===lang && root.dir===(lang==="ar"?"rtl":"ltr") && el(".hours").textContent.includes(saturday),lang+" hours");
    const building=image("#contact img");
    building.loading="eager";
    await building.decode();
    check(building.src.endsWith("/gallery/building.jpg") && building.naturalWidth>0,"premises");
    el("#contact [data-book]").click();
    check(el("#review").textContent===review,"localized booking");
    el("#close").click();
    await navigate("#cars",click("header .cars"));
    check(el("#workshop").hidden && el("#home").hidden && document.activeElement===el("#cars h1"),"isolated inventory focus");
    check(el("#cars h1").textContent===cars && el(".demo").textContent.includes(demo),"localized inventory");
    fits();
    el(".reset").click();
    const total=cards().length;
    check(total>=6 && new Set(cards().map(a=>a.hash)).size===total && el(".count").textContent.endsWith(String(total)),"unique inventory");
    for(const [sort,first] of [["asc","nissan-qashqai"],["desc","bmw-420d"],["km","opel-astra"]]) {
      choose("sort",sort);
      check(cards()[0].hash==="#cars/"+first,sort+" ordering");
    }
    choose("make","BMW");
    choose("fuel","petrol");
    check(!cards().length && el(".count").textContent.includes(empty),lang+" empty");
    choose("fuel","diesel");
    check(cards().length===2 && cards().every(a=>a.hash.startsWith("#cars/bmw-")),"combined filters");
    field("make").add(new Option("invalid","qa-invalid"));
    choose("make","qa-invalid");
    check(cards().length===2,"invalid filter rejected");
    choose("make","Audi");
    check(cards().length===1 && cards()[0].hash===q3,"Audi match");
    await navigate(q3,click(".listing"));
    fits();
    const facts=el(".summary .facts").textContent;
    check(!document.querySelector("dialog[open]") && el(".summary h1").textContent==="Audi Q3" &&
      el(".summary .demo").textContent.includes(demo) && el(".summary .price").textContent.replace(/\D/g,"")==="14950" &&
      facts.includes("05/2014") && facts.includes("140") && /98\D600/.test(facts) &&
      document.querySelectorAll(".summary dd").length===6,"full Audi specs");
    check(el(".equipment").textContent.includes(tech) && document.querySelectorAll(".group").length>=3,"equipment");
    const inquiry=new URL(el(".summary a.primary").getAttribute("href")!);
    const message=inquiry.searchParams.get("text")!;
    check(inquiry.origin+inquiry.pathname==="https://wa.me/491634054094" && message.includes("Audi Q3") &&
      message.includes(drive) && el(".summary a.outline").getAttribute("href")==="tel:+491634054094","test drive");
    const viewer=image(".viewer img");
    check(getComputedStyle(viewer).objectFit==="contain" && el(".viewer .next").ariaLabel===next,"photo presentation");
    el(".thumb:nth-child(2)").click();
    check(viewer.src===image(".thumb:nth-child(2) img").src && el(".viewer .counter").textContent.startsWith("02"),"thumbnail");
    el(".viewer .prev").click();
    check(viewer.src===image(".thumb img").src,"previous photo");
    el(".viewer .next").click();
    el(".expand").click();
    el(".lightbox[open]").dispatchEvent(new KeyboardEvent("keydown",{key:lang==="ar"?"ArrowLeft":"ArrowRight",bubbles:true}));
    check(image(".lightbox img").src===image(".thumb:nth-child(3) img").src && el(".lightbox .counter").textContent.startsWith("03"),"keyboard photo");
    el(".dismiss").click();
    choose("language",lang==="en"?"de":"en");
    check(location.hash===q3 && el(".viewer .counter").textContent.startsWith("03"),"locale retains detail");
    await navigate("#cars",()=>history.back());
    check(field("make").value==="Audi" && field("fuel").value==="diesel" && field("sort").value==="km" && cards().length===1,"retained filters");
    await navigate(q3,()=>history.forward());
    check(el(".summary h1").textContent==="Audi Q3","forward detail");
    await navigate("#cars",click(".back"));
    el(".reset").click();
    check(cards().length===total && field("sort").value==="featured","reset");
  }
  const covers=cards().map(a=>({hash:a.hash,cover:a.querySelector("img")!.src}));
  for(const {hash,cover} of covers) {
    await navigate(hash,click(`.listing[href="${hash}"]`));
    const thumbs=Array.from(document.querySelectorAll<HTMLImageElement>(".thumb img"));
    check(new Set(thumbs.map(img=>img.src)).size>=2 && thumbs[0].src===cover && image(".viewer img").src===cover,hash+" cover");
    for(const img of thumbs) {
      check(img.src.startsWith(new URL("../../../public/uploads/cars/"+hash.slice(6)+"-",location.href).href) &&
        /\/[\w-]+_md\.webp$/.test(img.src),hash+" paired local image");
      await img.decode();
      check(img.naturalWidth>0,hash+" decoded");
    }
    await navigate("#cars",click(".back"));
  }
  for(const suffix of ["unknown","%E0%A4%A","audi-q3%2F","%3Cqa-marker%3E","constructor"]) {
    const hash="#cars/"+suffix;
    await navigate(hash,()=>{location.hash=hash;});
    check(cards().length===covers.length && !document.querySelector(".detail,qa-marker") &&
      !el("#cars").innerHTML.includes("qa-marker"),"safe gallery fallback "+suffix);
  }
}
