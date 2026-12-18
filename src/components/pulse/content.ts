import type { Language } from '@/types';
import { WHATSAPP_NUMBER, PHONE, ADDRESS } from '@/lib/constants';

export const content = (lang:Language) => {
  const t=(de:string,ar:string,en:string)=>lang==="ar"?ar:lang==="en"?en:de;
  const assets="/";
  const services = [
    ["diagnostics", t("Diagnose","تشخيص الأعطال","Diagnostics"), t("Warnleuchte an? Wir lesen den Fehlerspeicher aus und prüfen, wo die Ursache liegt.","ظهرت إشارة تحذير؟ نقرأ رموز الأعطال ونبحث عن السبب.","Warning light on? We read the fault codes and track down the cause.")],
    ["tires", t("Reifenservice","خدمة الإطارات","Tyre service"), t("Beim Radwechsel prüfen wir Profil und Luftdruck und wuchten die Räder aus.","نبدّل العجلات ونضبط توازنها ونفحص ضغط الهواء وعمق النقشة.","We change and balance your wheels and check tread depth and tyre pressure.")],
    ["inspection", t("Inspektion","الفحص الدوري","Inspection"), t("Wir kontrollieren Bremsen, Beleuchtung und Flüssigkeitsstände.","نفحص المكابح والإضاءة ومستويات السوائل.","We check your brakes, lights and fluid levels.")],
    ["oil", t("Ölwechsel","تغيير الزيت","Oil change"), t("Frisches Öl und ein neuer Filter, abgestimmt auf Ihren Motor.","نغيّر الزيت والفلتر بما يناسب محرك سيارتك.","Fresh oil and a new filter matched to your engine.")],
    ["ac", t("Klimaservice","صيانة المكيّف","Air conditioning"), t("Bleibt die Luft warm? Wir prüfen die Kühlleistung Ihrer Klimaanlage.","الهواء ما زال دافئًا؟ نفحص قدرة نظام التكييف على التبريد.","Still blowing warm air? We test how well your air conditioning cools.")],
    ["body", t("Karosserie","إصلاح الهيكل","Bodywork"), t("Wir sehen uns Dellen und Kratzer an und besprechen die Reparatur mit Ihnen.","نعاين الانبعاجات والخدوش ونناقش معك خيارات الإصلاح.","We inspect dents and scratches and talk you through your repair options.")]
  ].map(([id,name,text]) => ({name,text,photo:`${assets}images/services/service-${id}.webp`}));
  const scenes: [string,string,number][]=[
    [t("Wieder in\nBestform","سيارتك\nبأفضل حال","Back in\nshape"),t("Diagnose, Wartung und Reparatur in Ihrer Kfz-Werkstatt in Aurich.","ورشتك في أوريخ لتشخيص الأعطال وصيانة السيارات وإصلاحها.","Diagnostics, servicing and repairs at your local workshop in Aurich."),0],
    [t("Alles im\nBlick","فحص\nبكل دقّة","A closer\nlook"),services[2].text,2],
    [t("Frisches\nMotoröl","زيت جديد\nلمحرّكك","Fresh\nengine oil"),services[3].text,3],
    [t("Sicher\nauf Tour","ثبات على\nالطريق","A steady\nride"),services[1].text,1],
    [t("Wann passt es?","متى يناسبك؟","When suits you?"),t("Service auswählen und Termin per WhatsApp anfragen.","اختر الخدمة واطلب موعدك عبر واتساب.","Choose a service and request an appointment via WhatsApp."),0]
  ];
  // Section titles carry one accent word, rendered italic and cyan by the
  // stylesheet. Splitting in code (never in markup) keeps the text plain JSX.
  const split=(de:[string,string],ar:[string,string],en:[string,string])=>{
    const [lead,accent]=lang==="ar"?ar:lang==="en"?en:de;
    return {lead,accent};
  };
  return {
    t,services,assets,scenes,
    home:t("Werkstatt","الورشة","Workshop"), cars:t("Fahrzeuge","السيارات","Cars"), book:t("Termin anfragen","طلب موعد","Request an appointment"),
    about:t("Über uns","من نحن","About us"), contact:t("Kontakt","اتصل بنا","Contact"), offers:t("Leistungen","الخدمات","Services"),
    titles:{
      offers:split(["Unsere","Leistungen"],["خدماتنا","المتكاملة"],["Our","services"]),
      about:split(["Über","uns"],["تعرّف","علينا"],["About","us"]),
      contact:split(["Besuchen","Sie uns"],["تفضّل","بزيارتنا"],["Visit","us"]),
      cars:split(["Unsere","Fahrzeuge"],["سياراتنا","المتوفرة"],["Our","vehicles"])
    },
    groups:{
      safety:t("Sicherheit","الأمان","Safety"),
      media:t("Multimedia","الوسائط","Multimedia"),
      drive:t("Fahrwerk & Antrieb","الشاسيه والمحرك","Chassis & drive"),
      comfort:t("Komfort","الراحة","Comfort"),
      other:t("Weitere Ausstattung","تجهيزات أخرى","More equipment")
    },
    address:ADDRESS, phone:PHONE.slice(0,4)+" "+PHONE.slice(4), tel:`tel:+${WHATSAPP_NUMBER}`,
    wa:`https://wa.me/${WHATSAPP_NUMBER}`
  };
};

export type PulseContent = ReturnType<typeof content>;
export type PulseGroup = keyof PulseContent['groups'];
