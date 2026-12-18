"use strict";

(() => {
  const $=selector=>document.querySelector(selector);
  const root=document.documentElement;
  const dialog=$("dialog");
  let c=window.pulseContent(root.lang);
  let current=-1;
  const icons={
    phone:"M4 3H8L10 8L7.5 10.5Q9 14 13.5 16.5L16 14L21 16V20Q21 22 17 21Q5 18 3 6Q3 3 4 3Z",
    chat:"M4 17A10 10 0 1 1 8 21L2 22Z M8 10H16M8 14H13",
    pin:"M12 22Q4 14 4 9A8 8 0 0 1 20 9Q20 14 12 22ZM15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9",
    clock:"M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 15",
    mail:"M2 5H22V19H2ZM2 5L12 13L22 5",
    arrow:"M3 12H21M14 5L21 12L14 19",
    down:"M12 2V22M5 15L12 22L19 15",
    menu:"M2 8H22M2 16H22",
    close:"M4 4L20 20M4 20L20 4",
    calendar:"M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20M8 15L11 18L16 13"
  };
  const icon=id=>`<svg class="${id}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id]}"/></svg>`;
  const book=(i=0)=>`<button class="primary" data-book="${i}">${icon("calendar")}${c.book}</button>`;
  const photo=(src,alt="")=>`<img loading="lazy" src="${src}" alt="${alt}">`;
  const reveal=new IntersectionObserver(entries=>{
    for(const entry of entries) entry.target.classList.toggle("seen",entry.isIntersecting);
  });
  function header() {
    const {t}=c;
    $("header").innerHTML=`<a href="#home" class="brand" dir="ltr">
      <svg viewBox="0 0 64 42" aria-hidden="true"><path d="M0 39L25 3H36L11 39ZM17 39L42 3H50L64 39H51L44 20L38 29H43L47 39Z"/></svg>AutoNova</a>
      <nav id="nav"><a href="#home">${c.home}</a><a href="#services">${c.offers}</a><a href="#about">${c.about}</a><a href="#contact">${c.contact}</a></nav>
      <a class="cars" href="#cars">${c.cars}${icon("arrow")}</a>
      <select id="language" dir="ltr" aria-label="${t("Sprache","اللغة","Language")}"><option value="ar">AR</option><option value="en">EN</option><option value="de">DE</option></select>
      <button id="menu" aria-label="${t("Menü","القائمة","Menu")}" aria-controls="nav" aria-expanded="false">${icon("menu")}</button>`;
    $("#language").value=root.lang;
    $("#language").onchange=switchLanguage;
    $("#track").innerHTML=`<a href="#services">${icon("down")}${t("Alle Leistungen","كل الخدمات","All services")}</a>
      <div dir="ltr"><span id="number"></span><span class="rail"><i></i></span>05</div>
      <a href="tel:+491634054094" dir="ltr">0163 4054094</a>`;
  }
  function contact() {
    const {t,address,assets}=c;
    return `<section id="contact"><div><h2>${t("Besuchen Sie uns","تفضّل بزيارتنا","Visit us")}</h2>
      <address><strong>${icon("pin")}${t("Adresse","العنوان","Address")}</strong><bdi>${address}</bdi>
      <a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}">${t("Route planen","الاتجاهات","Get directions")}${icon("arrow")}</a></address>
      <div class="hours"><strong>${icon("clock")}${t("Öffnungszeiten","أوقات العمل","Opening hours")}</strong>
      <div>${t("Montag – Freitag","الإثنين – الجمعة","Monday – Friday")}<bdi dir="ltr">08:00 – 17:00</bdi></div>
      <div>${t("Samstag","السبت","Saturday")}<span>${t("Nach Vereinbarung","بموعد مسبق","By appointment")}</span></div></div>
      <div class="reach"><a class="primary" href="tel:+491634054094">${icon("phone")}<bdi dir="ltr">0163 4054094</bdi></a>
      <a class="outline" href="${c.wa}">${icon("chat")}WhatsApp</a></div>
      <div class="reach"><a href="mailto:Nova.i@gmx.de">${icon("mail")}Nova.i@gmx.de</a>
      <button data-book="0">${icon("calendar")}${c.book}</button></div></div>
      <div>${photo(assets+"gallery/building.jpg","AutoNova Aurich")}
      <div id="map"><p>${t("Beim Laden wird Ihre IP-Adresse an Google übermittelt.","عند تحميل الخريطة، يتلقى Google عنوان IP الخاص بك.","Loading the map shares your IP address with Google.")}</p>
      <button id="load">${t("Google Maps laden","تحميل خرائط Google","Load Google Maps")}${icon("arrow")}</button></div></div></section>`;
  }
  function workshop() {
    const {t,assets}=c;
    reveal.disconnect();
    $("#workshop").innerHTML=`<section id="services"><h2>${c.offers}</h2><div class="grid">
      ${c.services.map((s,i)=>`<article>${photo(s.photo)}<div><h3>${s.name}</h3><p>${s.text}</p>
        <button data-book="${i}">${c.book}${icon("arrow")}</button></div></article>`).join("")}</div></section>
      <section id="about"><h2>${c.about}</h2>
      <p>${t("An der Leerer Landstraße in Aurich finden Sie unsere Werkstatt und unseren Fahrzeughandel unter einem Dach. Bringen Sie Ihr Auto zur Annahme und besprechen Sie mit uns, was Ihnen aufgefallen ist.","في شارع ليرر لاندشتراسه في أوريخ تجتمع ورشتنا ومعرض سياراتنا تحت سقف واحد. أخبرنا بما لاحظته في سيارتك عند الاستقبال لنناقش الخطوة التالية.","Our workshop and showroom share a home on Leerer Landstraße in Aurich. Tell us what you’ve noticed about your car at reception and we’ll discuss the next steps.")}</p>
      <div class="grid">${["entrance","registration","workplace","waiting-room"].map((file,i)=>`<figure>${photo(`${assets}gallery/${file}.jpg`)}
      <figcaption>${t(["Einfahrt","Annahme","Werkstatt","Wartebereich"],["المدخل","الاستقبال","الورشة","صالة الانتظار"],["Entrance","Reception","Workshop","Waiting area"])[i]}</figcaption></figure>`).join("")}</div></section>
      ${contact()}<footer><a dir="ltr" href="#home">AutoNova · Aurich ↑</a><a href="#services">${c.offers}</a></footer>`;
    document.querySelectorAll("#workshop img").forEach(img=>reveal.observe(img));
  }
  function scene(progress) {
    const index=Math.round(progress);
    const copy=$("#copy");
    if(index!==current) {
      current=index;
      const [headline,text,id]=c.scenes[index];
      const tag=index?"h2":"h1";
      copy.className=index===4?"center":index%2?"opposite":"";
      copy.innerHTML=`<${tag}></${tag}><p></p>${book(id)}`;
      const heading=copy.firstElementChild;
      headline.split("\n").forEach((line,i)=>{
        if(i) heading.append(" ",document.createElement("br"));
        heading.append(line);
      });
      heading.append(document.createElement("em"));
      heading.lastChild.textContent=".";
      copy.querySelector("p").textContent=text;
      $("#number").textContent=`0${index+1}`;
    }
    const fade=Math.max(0,Math.abs(progress-index)-.24)/.26;
    copy.inert=fade>.8;
    copy.style.opacity=1-fade;
    copy.style.translate=`0 calc(-50% + ${(index-progress)*fade*92}px)`;
    $(".rail i").style.width=`${20+progress*20}%`;
  }
  function modal(title,body) {
    dialog.innerHTML=`<button id="close" aria-label="${c.t("Schließen","إغلاق","Close")}">${icon("close")}</button>
      <h2 id="title">${title}</h2>${body}`;
    if(!dialog.open) dialog.showModal();
    dialog.querySelector("select, a, [data-book]")?.focus();
  }
  function review() {
    const i=dialog.querySelector("select")?.selectedIndex;
    if(!Number.isInteger(i)||!c.services[i]) return;
    const name=c.services[i].name;
    const note=c.t(`Hallo AutoNova, ich möchte einen Termin für ${name} anfragen. Wann wäre das möglich?`,`مرحبًا أوتونوفا، أود طلب موعد لخدمة ${name}. ما الأوقات المناسبة؟`,`Hello AutoNova, when could I book an appointment for ${name}?`);
    modal(c.t("Anfrage prüfen","مراجعة الطلب","Review request"),`<p>${note}</p>
      <p>${c.t("Sie senden die Nachricht selbst in WhatsApp. Der Termin muss noch bestätigt werden.","أرسل الرسالة بنفسك عبر واتساب وانتظر تأكيد الموعد.","Send the message yourself in WhatsApp and wait for confirmation.")}</p>
      <button data-book="${i}">${c.t("Ändern","تعديل","Edit")}</button>
      <a class="primary" href="${c.wa}?text=${encodeURIComponent(note)}">${c.t("WhatsApp öffnen","فتح واتساب","Open WhatsApp")}</a>`);
  }
  function loadMap() {
    const frame=document.createElement("iframe");
    frame.title=c.address;
    frame.referrerPolicy="no-referrer";
    frame.src=`https://www.google.com/maps?q=${encodeURIComponent(c.address)}&output=embed`;
    $("#map").replaceChildren(frame);
  }
  function menu(open) {
    $("#menu").setAttribute("aria-expanded",String(open));
    $("#nav").classList.toggle("open",open);
  }
  function switchLanguage() {
    const anchor=[...document.querySelectorAll("#workshop section")].find(el=>el.getBoundingClientRect().bottom>90);
    const offset=anchor?.getBoundingClientRect().top;
    const lang=$("#language").value;
    root.lang=["ar","en","de"].includes(lang)?lang:"de";
    root.dir=root.lang==="ar"?"rtl":"ltr";
    c=window.pulseContent(root.lang);
    current=-1;
    header();
    workshop();
    route(false);
    $("#language").focus({preventScroll:true});
    if(anchor && offset<100) scrollBy(0,document.getElementById(anchor.id).getBoundingClientRect().top-offset);
  }
  const actions={load:loadMap,close:()=>dialog.close(),review};
  document.addEventListener("click",event=>{
    const target=event.target.closest("button,a");
    const toggle=target?.id==="menu";
    menu(toggle && !$("#nav").classList.contains("open"));
    if(!target || toggle) return;
    if(dialog.open && target.hash) dialog.close();
    if(Object.hasOwn(actions,target.id)) actions[target.id]();
    if(target.dataset.book!==undefined) {
      modal(c.book,`<label>${c.offers}<select>${c.services.map((s,i)=>`<option ${i===Number(target.dataset.book)?"selected":""}>${s.name}</option>`).join("")}</select></label>
        <button class="primary" id="review">${c.t("Anfrage prüfen","مراجعة الطلب","Review request")}</button>`);
    }
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape") menu(false);
  });
  header();
  workshop();
  const redraw=window.mountPulse($(".stage"),scene);
  const routes=new Map(c.fleet.map(car=>["#cars/"+car.slug,car]));
  function route(navigate=true) {
    const hash=location.hash;
    const showroom=hash.startsWith("#cars");
    const car=routes.get(hash);
    if(dialog.open) dialog.close();
    $("#home").hidden=$("#workshop").hidden=showroom;
    const host=$("#cars");
    host.hidden=!showroom;
    host.replaceChildren();
    document.title=`${showroom?car?.name??c.cars:c.home} · AutoNova Aurich`;
    if(showroom) window.pulseCars(host,c,car,icon,navigate);
    else {
      if(current<0) scene(0);
      redraw();
    }
    if(navigate) focusDestination(hash,showroom,host);
  }
  function focusDestination(hash,showroom,host) {
    const anchor=["#services","#about","#contact"].includes(hash)?document.getElementById(hash.slice(1)):null;
    if(anchor) anchor.scrollIntoView();
    else scrollTo(0,0);
    const heading=showroom?host.querySelector("h1"):(anchor??$("#copy")).querySelector("h1,h2");
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  }
  addEventListener("hashchange",()=>route());
  route();
})();
