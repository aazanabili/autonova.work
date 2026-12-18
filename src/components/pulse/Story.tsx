import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { content } from './content';
import { Icon } from './icons';
import { mountPulse } from './particles';
import s from './Pulse.module.css';

export default function Story({book}:{book:(index:number)=>void}) {
  const {language}=useLanguage();
  const c=content(language);
  const story=useRef<HTMLDivElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const copy=useRef<HTMLDivElement>(null);
  const rail=useRef<HTMLElement>(null);
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  useEffect(()=>{
    if(!story.current || !stage.current) return;
    let active=-1;
    return mountPulse(stage.current,story.current,paused,progress=>{
      const current=Math.round(progress);
      const el=copy.current;
      if(!el || !rail.current) return;
      if(active!==current){
        active=current;
        setIndex(active);
      }
      const fade=Math.max(0,Math.abs(progress-current)-.24)/.26;
      el.inert=fade>.8 && !el.matches(':focus-within');
      el.style.opacity=String(1-fade);
      el.style.translate=`0 calc(-50% + ${(current-progress)*fade*92}px)`;
      rail.current.style.width=`${20+progress*20}%`;
    });
  },[paused,language]);
  const [headline,text,id]=c.scenes[index];
  const [first,second]=headline.split('\n');
  const number=new Intl.NumberFormat(language,{minimumIntegerDigits:2});
  const side=index===4?s.center:index%2?s.opposite:'';
  return <div className={s.home} ref={story}>
    <div className={s.stage} ref={stage}>
      <canvas aria-hidden="true"/>
      <div className={`${s.copy} ${side}`} ref={copy}>
        <h1>{first}{second && <> <br/>{second}</>}<em>.</em></h1>
        <p>{text}</p>
        <button className={s.primary} data-magnet onClick={()=>book(id)}><Icon name="calendar"/>{c.book}</button>
      </div>
      <div className={s.track}>
        <Link href="/#services"><Icon name="down"/>{c.t('Alle Leistungen','كل الخدمات','All services')}</Link>
        <div dir="ltr">
          <span className={s.number}>{number.format(index+1)}</span>
          <span className={s.rail}><i ref={rail}/></span>{number.format(5)}
          <button className={s.pause} onClick={()=>setPaused(!paused)}
            aria-label={paused?c.t('Animation starten','تشغيل الحركة','Play animation'):c.t('Animation pausieren','إيقاف الحركة','Pause animation')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paused?'M6 4L20 12L6 20Z':'M8 4V20M16 4V20'}/></svg>
          </button>
        </div>
        <a href={c.tel} dir="ltr">{c.phone}</a>
      </div>
    </div>
  </div>;
}
