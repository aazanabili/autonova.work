"use strict";

(() => {
  const filters={make:"",fuel:"",sort:"featured"};
  let index=0;
  const paths={
    expand:"M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15",
    gauge:"M3 18A10 10 0 1 1 21 18H3ZM12 15L17 9M6 12H7M12 6V7",
    engine:"M2 10V16M2 13H5M5 8H8L10 6H15L18 9V11H21V9H22V18H21V16H18V19H11L8 16H5ZM12 6V3M9 3H15",
    pump:"M3 21H15M5 21V3H14V21M5 10H14M14 13Q17 12 17 16V17A2 2 0 0 0 21 17V8L17 4M18 5V9H21",
    gear:"M6 5V19M12 5V19M18 5V12H6M4 5H8M10 5H14M16 5H20M4 19H8M10 19H14",
    seat:"M8 7A2.5 2.5 0 1 1 8 2A2.5 2.5 0 1 1 8 7M4 10L7 20H17M9 10L11 15H18L21 21",
    check:"M4 12L9 17L20 6",
    next:"M9 5L16 12L9 19",prev:"M15 5L8 12L15 19"
  };
  function add(parent,tag,style="",text=""){
    const node=document.createElement(tag);
    node.className=style;
    node.textContent=text;
    parent.append(node);
    return node;
  }
  function glyph(parent,id){
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");
    const path=document.createElementNS(ns,"path");
    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("aria-hidden","true");
    path.setAttribute("d",paths[id]);
    svg.append(path);
    parent.prepend(svg);
  }
  function button(parent,style,label,action){
    const node=add(parent,"button",style);
    node.ariaLabel=label;
    node.onclick=action;
    return node;
  }
  function back(host,c,icon,detail){
    const link=add(host,"a","back");
    link.href=detail?"#cars":"#home";
    link.innerHTML=icon("arrow");
    link.append(detail?c.cars:c.home);
  }
  function facts(car,{t},format){
    return [
      ["calendar",t("Erstzulassung","أول تسجيل","First registration"),car.registration],
      ["gauge",t("Kilometerstand","المسافة المقطوعة","Mileage"),format.format(car.km)+t(" km"," كم"," km")],
      ["engine",t("Leistung","القوة","Power"),car.power+t(" PS"," حصان"," PS")],
      ["pump",t("Kraftstoff","الوقود","Fuel"),car.fuel==="diesel"?t("Diesel","ديزل","Diesel"):t("Benzin","بنزين","Petrol")],
      ["gear",t("Getriebe","ناقل الحركة","Transmission"),car.automatic?t("Automatik","أوتوماتيكي","Automatic"):t("Manuell","يدوي","Manual")],
      ["seat",t("Sitzplätze","المقاعد","Seats"),"5"]
    ];
  }
  function summary(parent,car,c,format,icon,detail){
    const title=add(parent,detail?"h1":"h2");
    add(title,"bdi","model",car.name);
    add(parent,"bdi","variant",car.variant);
    const price=add(parent,"bdi","price",format.price.format(car.price));
    price.dir="ltr";
    const list=add(parent,"dl","facts");
    const specs=facts(car,c,format.number);
    for(const [id,key,value] of detail?specs:specs.slice(0,4)){
      const row=add(list,"div");
      const label=add(row,"dt","",key);
      if(id==="calendar") label.insertAdjacentHTML("afterbegin",icon("calendar"));
      else glyph(label,id);
      add(add(row,"dd"),"bdi","",value);
    }
  }
  function inventory(host,c,format,icon){
    const {t}=c;
    back(host,c,icon,false);
    add(host,"h1","",c.cars);
    add(host,"p","demo",c.demo);
    const bar=add(host,"div","filters");
    const controls=[];
    function select(key,label,options){
      const field=add(bar,"label","",label);
      const input=add(field,"select");
      input.id=key;
      for(const [value,name] of options) input.add(new Option(name,value));
      input.value=filters[key];
      input.onchange=()=>{
        if(!options.some(([code])=>code===input.value)) return;
        filters[key]=input.value;
        update();
      };
      controls.push(input);
    }
    select("make",t("Marke","الماركة","Make"),[
      ["",t("Alle Marken","كل الماركات","All makes")],
      ...Array.from(new Set(c.fleet.map(car=>car.make)),make=>[make,make])
    ]);
    select("fuel",t("Kraftstoff","الوقود","Fuel"),[
      ["",t("Alle Kraftstoffe","كل الأنواع","All fuels")],["diesel",t("Diesel","ديزل","Diesel")],["petrol",t("Benzin","بنزين","Petrol")]
    ]);
    select("sort",t("Sortierung","الترتيب","Sort by"),[
      ["featured",t("Empfohlen","المقترحة","Featured")],["asc",t("Preis aufsteigend","الأقل سعرًا","Lowest price")],
      ["desc",t("Preis absteigend","الأعلى سعرًا","Highest price")],["km",t("Wenigste Kilometer","الأقل مسافة","Lowest mileage")]
    ]);
    const reset=t("Zurücksetzen","إعادة ضبط","Reset");
    button(bar,"reset",reset,()=>{
      for(const input of controls) input.selectedIndex=0;
      Object.assign(filters,{make:"",fuel:"",sort:"featured"});
      update();
    }).textContent=reset;
    const count=add(host,"p","count");
    count.setAttribute("role","status");
    const grid=add(host,"div","fleet");
    function update(){
      const cars=c.fleet.filter(car=>(!filters.make||filters.make===car.make)&&(!filters.fuel||filters.fuel===car.fuel));
      if(filters.sort==="asc") cars.sort((a,b)=>a.price-b.price);
      if(filters.sort==="desc") cars.sort((a,b)=>b.price-a.price);
      if(filters.sort==="km") cars.sort((a,b)=>a.km-b.km);
      count.textContent=cars.length?`${t("Treffer","النتائج","Results")}: ${cars.length}`:
        t("Keine Treffer. Setzen Sie die Filter zurück.","لا توجد نتائج. جرّب إعادة ضبط الفلاتر.","No matches. Try resetting the filters.");
      grid.replaceChildren();
      for(const car of cars){
        const link=add(grid,"a","listing");
        link.href="#cars/"+car.slug;
        const image=add(link,"img");
        image.alt=car.name;
        image.loading="lazy";
        image.src=car.photos[0];
        summary(link,car,c,format,icon,false);
        const more=add(link,"span","more",t("Details ansehen","عرض التفاصيل","View details"));
        more.insertAdjacentHTML("beforeend",icon("arrow"));
      }
    }
    update();
  }
  function gallery(parent,car,{t},icon){
    const rail=add(parent,"div","gallery");
    const stage=add(rail,"div","viewer");
    const thumbs=add(rail,"div","thumbs");
    const box=add(rail,"dialog","lightbox");
    box.ariaLabel=car.name;
    const views=[stage,box].map(container=>{
      const image=add(container,"img");
      const count=add(container,"span","counter");
      count.dir="ltr";
      count.setAttribute("aria-live","polite");
      glyph(button(container,"prev",t("Vorheriges Bild","الصورة السابقة","Previous photo"),()=>show(index-1)),"prev");
      glyph(button(container,"next",t("Nächstes Bild","الصورة التالية","Next photo"),()=>show(index+1)),"next");
      return {image,count};
    });
    const expand=button(stage,"expand",t("Vollbild","ملء الشاشة","Full screen"),()=>box.showModal());
    glyph(expand,"expand");
    button(box,"dismiss",t("Schließen","إغلاق","Close"),()=>box.close()).innerHTML=icon("close");
    const photo=t("Bild","صورة","Photo");
    const buttons=car.photos.map((src,i)=>{
      const thumb=button(thumbs,"thumb",`${photo} ${i+1}`,()=>show(i));
      const image=add(thumb,"img");
      image.alt="";
      image.src=src;
      return thumb;
    });
    function show(i){
      const total=buttons.length;
      index=(i+total)%total;
      for(const {image,count} of views){
        image.alt=`${car.name} · ${photo} ${index+1}`;
        image.src=car.photos[index];
        count.textContent=`0${index+1} / 0${total}`;
      }
      buttons.forEach((thumb,n)=>thumb.setAttribute("aria-pressed",String(index===n)));
    }
    rail.onkeydown=event=>{
      if(!["ArrowRight","ArrowLeft"].includes(event.key)) return;
      event.preventDefault();
      show(index+((event.key==="ArrowRight")===(document.dir==="ltr")?1:-1));
    };
    show(index);
  }
  function equipment(host,car,{t},format){
    const panel=add(host,"div","equipment");
    const tech=add(panel,"section");
    add(tech,"h2","",t("Technische Daten","البيانات الفنية","Technical data"));
    const list=add(tech,"dl");
    const rows=[
      [t("Hubraum","سعة المحرك","Displacement"),format.number.format(car.cc)+t(" cm³"," سم³"," cm³")],
      [t("Motorleistung","قدرة المحرك","Engine output"),Math.round(car.power*.7355)+t(" kW"," كيلوواط"," kW")],
      [t("Antrieb","نظام الدفع","Drive"),car.make==="BMW"?t("Hinterrad","خلفي","Rear-wheel"):t("Vorderrad","أمامي","Front-wheel")],
      [t("Türen","الأبواب","Doors"),"5"]
    ];
    for(const [label,value] of rows){
      const row=add(list,"div");
      add(row,"dt","",label);
      add(row,"dd","",value);
    }
    const extras=add(panel,"section");
    add(extras,"h2","",t("Ausstattung","التجهيزات","Equipment"));
    const groups=[
      [t("Komfort","الراحة","Comfort"),t("Klimaautomatik","تكييف أوتوماتيكي","Climate control"),t("Sitzheizung","تدفئة المقاعد","Heated seats")],
      [t("Sicherheit","السلامة","Safety"),t("Einparkhilfe","حساسات الركن","Parking sensors"),t("Stabilitätskontrolle","نظام الثبات","Stability control")],
      [t("Multimedia","الوسائط","Media"),t("Navigation","نظام الملاحة","Navigation"),t("Bluetooth","بلوتوث","Bluetooth")]
    ];
    for(const [label,...items] of groups){
      const group=add(extras,"div","group");
      add(group,"strong","",label);
      for(const item of items) glyph(add(group,"span","",item),"check");
    }
  }
  function detail(host,car,c,format,icon){
    const {t}=c;
    back(host,c,icon,true);
    const body=add(host,"div","detail");
    gallery(body,car,c,icon);
    const info=add(body,"section","summary");
    summary(info,car,c,format,icon,true);
    const message=t(`Hallo AutoNova, wann kann ich den ${car.name} ${car.variant} Probe fahren?`,
      `مرحبًا أوتونوفا، متى يمكنني تجربة قيادة ${car.name} ${car.variant}؟`,
      `Hello AutoNova, when could I test drive the ${car.name} ${car.variant}?`);
    const drive=add(info,"a","primary");
    drive.href=c.wa+"?text="+encodeURIComponent(message);
    drive.innerHTML=icon("chat");
    drive.append(t("Probefahrt per WhatsApp","طلب تجربة قيادة عبر واتساب","Test drive via WhatsApp"));
    const call=add(info,"a","outline");
    call.href="tel:+491634054094";
    call.innerHTML=icon("phone");
    add(call,"bdi","","0163 4054094").dir="ltr";
    add(info,"p","demo",c.demo);
    equipment(host,car,c,format);
    back(host,c,icon,true);
  }
  window.pulseCars=(host,c,car,icon,navigate)=>{
    const locale=c.t("de-DE","ar-EG-u-nu-latn","en-GB");
    const format={number:new Intl.NumberFormat(locale),price:new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",maximumFractionDigits:0})};
    if(navigate) index=0;
    if(car) detail(host,car,c,format,icon);
    else inventory(host,c,format,icon);
  };
})();
