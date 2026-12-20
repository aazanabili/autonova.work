import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { content } from './content';
import { Icon } from './icons';
import s from './Pulse.module.css';

export default function Booking({initial,close}:{initial:number;close:()=>void}){
  const {language}=useLanguage();
  const {t,services,offers,book,wa}=content(language);
  const dialog=useRef<HTMLDialogElement>(null);
  const [choice,choose]=useState(initial);
  const [review,setReview]=useState(false);
  const name=services[choice].name;
  const note=t(`Hallo AutoNova, ich möchte einen Termin für ${name} anfragen. Wann wäre das möglich?`,
    `مرحبًا أوتونوفا، أود طلب موعد لخدمة ${name}. ما الأوقات المناسبة؟`,
    `Hello AutoNova, when could I book an appointment for ${name}?`);
  const check=t('Anfrage prüfen','مراجعة الطلب','Review request');
  useEffect(()=>{
    const modal=dialog.current;
    modal?.showModal();
    return ()=>modal?.close();
  },[]);
  useEffect(()=>{
    dialog.current?.querySelector<HTMLElement>('select, a')?.focus();
  },[review]);
  return <dialog ref={dialog} aria-labelledby="booking-title" onClose={event=>{if(!event.currentTarget.open) close();}}>
    <button className={s.close} aria-label={t('Schließen','إغلاق','Close')} onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
    <h2 id="booking-title">{review?check:book}</h2>
    {review ? <>
      <p>{note}</p>
      <p>{t('Sie senden die Nachricht selbst in WhatsApp. Der Termin muss noch bestätigt werden.',
        'أرسل الرسالة بنفسك عبر واتساب وانتظر تأكيد الموعد.','Send the message yourself in WhatsApp and wait for confirmation.')}</p>
      <button onClick={()=>setReview(false)}>{t('Ändern','تعديل','Edit')}</button>
      <a className={s.primary} href={`${wa}?text=${encodeURIComponent(note)}`}>{t('WhatsApp öffnen','فتح واتساب','Open WhatsApp')}</a>
    </> : <>
      <label>{offers}<select value={choice} onChange={event=>{
        const index=event.target.selectedIndex;
        if(services[index]) choose(index);
      }}>{services.map(({name},i)=><option key={i} value={i}>{name}</option>)}</select></label>
      <button className={s.primary} onClick={()=>setReview(true)}>{check}</button>
    </>}
  </dialog>;
}
