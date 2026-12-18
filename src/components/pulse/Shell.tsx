'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { content } from './content';
import { Icon } from './icons';
import { useReveal } from './useReveal';
import s from './Pulse.module.css';

export default function PulseShell({children}:{children:ReactNode}) {
  const {language,setLanguage,isRTL}=useLanguage();
  const c=content(language);
  const [open,setOpen]=useState(false);
  const toggle=useRef<HTMLButtonElement>(null);
  const header=useRef<HTMLElement>(null);
  const shell=useRef<HTMLDivElement>(null);
  const anchor=useRef<{node:Element;top:number}|null>(null);
  useReveal(shell);
  useEffect(()=>{
    const saved=anchor.current;
    if(saved) window.scrollBy({top:saved.node.getBoundingClientRect().top-saved.top,behavior:'instant'});
    anchor.current=null;
  },[language]);
  function change(value:string){
    if(value!=='de' && value!=='ar' && value!=='en') return;
    const node=Array.from(document.querySelectorAll('main section[id]')).find(el=>el.getBoundingClientRect().bottom>90);
    if(node) anchor.current={node,top:node.getBoundingClientRect().top};
    setLanguage(value);
  }
  useEffect(()=>{
    if(!open) return;
    header.current?.querySelector<HTMLAnchorElement>('nav a')?.focus();
    function dismiss(event:Event){
      if(event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }
    function escape(event:KeyboardEvent){
      if(event.key!=='Escape') return;
      setOpen(false);
      toggle.current?.focus();
    }
    document.addEventListener('keydown',escape);
    document.addEventListener('pointerdown',dismiss);
    document.addEventListener('focusin',dismiss);
    return ()=>{
      document.removeEventListener('keydown',escape);
      document.removeEventListener('pointerdown',dismiss);
      document.removeEventListener('focusin',dismiss);
    };
  },[open]);
  return <div className={s.shell} ref={shell} lang={language} dir={isRTL?'rtl':'ltr'} id="top">
    <a className={s.skip} href="#main">{c.t('Zum Inhalt','انتقل إلى المحتوى','Skip to content')}</a>
    <header ref={header}>
      <Link href="/" className={s.brand} dir="ltr">
        <svg viewBox="0 0 64 42" aria-hidden="true"><path d="M0 39L25 3H36L11 39ZM17 39L42 3H50L64 39H51L44 20L38 29H43L47 39Z"/></svg>AutoNova
      </Link>
      <nav id="nav" className={open?s.open:undefined} onClick={()=>setOpen(false)}>
        <Link href="/">{c.home}</Link>
        <Link href="/#services">{c.offers}</Link><Link href="/#about">{c.about}</Link><Link href="/#contact">{c.contact}</Link>
      </nav>
      <Link className={s.cars} href="/cars">{c.cars}<Icon name="arrow"/></Link>
      <select className={s.language} dir="ltr" aria-label={c.t('Sprache','اللغة','Language')}
        value={language} onChange={event=>change(event.target.value)}>
        <option value="de">DE</option><option value="en">EN</option><option value="ar">AR</option>
      </select>
      <button className={s.menu} ref={toggle} aria-label={c.t('Menü','القائمة','Menu')}
        aria-controls="nav" aria-expanded={open} onClick={()=>setOpen(!open)}>
        <Icon name={open?'close':'menu'}/>
      </button>
      <i className={s.progress} data-progress aria-hidden="true"/>
    </header>
    <main id="main" tabIndex={-1}>{children}</main>
    <footer>
      <a dir="ltr" href="#top">AutoNova · Aurich ↑</a>
      <Link href="/#services">{c.offers}</Link><Link href="/#about">{c.about}</Link><Link href="/#contact">{c.contact}</Link>
      <Link href="/impressum">{c.t('Impressum','البيانات القانونية','Legal notice')}</Link>
      <Link href="/datenschutz">{c.t('Datenschutz','الخصوصية','Privacy')}</Link>
    </footer>
  </div>;
}
