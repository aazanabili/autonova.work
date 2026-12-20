import { useRef, useState, type KeyboardEvent, type TouchEvent } from 'react';
import Image from 'next/image';
import { useLanguage } from '@/contexts/LanguageContext';
import { content } from './content';
import { Icon } from './icons';
import { placeholder } from './vehicleData';
import Frame from './Frame';
import s from './Cars.module.css';

export function Photo({src,alt,eager=false}:{src:string;alt:string;eager?:boolean}){
  const [failed,setFailed]=useState('');
  return <Image unoptimized src={failed===src?placeholder:src} alt={alt} width={1000} height={674}
    loading={eager?'eager':'lazy'} onError={()=>setFailed(src)}/>;
}

export default function Gallery({images,title}:{images:string[];title:string}){
  const {language,isRTL}=useLanguage();
  const {t}=content(language);
  const [selected,select]=useState(0);
  const [expanded,expand]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const touch=useRef<{clientX:number;clientY:number}|null>(null);
  const thumbs=useRef<HTMLDivElement>(null);
  const total=images.length;
  const index=Math.min(selected,total-1);
  const position=(i:number)=>`${(i+1).toLocaleString(language)} / ${total.toLocaleString(language)}`;
  const caption=(i:number)=>`${title} · ${position(i)}`;
  function move(delta:number){
    const next=(index+delta+total)%total;
    select(next);
    if(!expanded) thumbs.current?.children[next]?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  function keys(event:KeyboardEvent){
    if(total<2 || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move((event.key==='ArrowRight')!==isRTL?1:-1);
  }
  function swipe(event:TouchEvent){
    const start=touch.current;
    touch.current=null;
    if(!start || total<2) return;
    const end=event.changedTouches[0];
    const dx=end.clientX-start.clientX;
    if(Math.abs(dx)>Math.max(45,Math.abs(end.clientY-start.clientY))) move((dx<0)!==isRTL?1:-1);
  }
  function open(){
    expand(true);
    dialog.current?.showModal();
  }
  const controls=total>1 && <>
    <button className={s.prev} aria-label={t('Vorheriges Bild','الصورة السابقة','Previous photo')} onClick={()=>move(-1)}><Icon name="prev"/></button>
    <button className={s.next} aria-label={t('Nächstes Bild','الصورة التالية','Next photo')} onClick={()=>move(1)}><Icon name="next"/></button>
    <span className={s.counter} dir="ltr" role="status">{position(index)}</span>
  </>;
  const image=<Photo src={images[index]} alt={caption(index)} eager/>;
  return <div className={s.gallery} onKeyDown={keys} onTouchStart={event=>{touch.current=event.touches[0];}}
    onTouchCancel={()=>{touch.current=null;}} onTouchEnd={swipe}>
    <Frame variant="viewer" className={s.viewer}>
      {image}
      {images[index]!==placeholder && <button className={s.expand} aria-label={t('Vollbild','ملء الشاشة','Fullscreen')} onClick={open}><Icon name="expand"/></button>}
      {controls}
    </Frame>
    {total>1 && <div className={s.thumbs} ref={thumbs}>{images.map((src,i)=>
      <button key={src} className={s.thumb} aria-pressed={i===index} onClick={()=>select(i)}>
        <Frame variant="thumb"><Photo src={src} alt={caption(i)}/></Frame>
      </button>)}</div>}
    <dialog className={s.lightbox} ref={dialog} aria-label={title} onClose={()=>expand(false)}>
      <button className={s.dismiss} aria-label={t('Schließen','إغلاق','Close')} onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
      {expanded && <>{image}{controls}</>}
    </dialog>
  </div>;
}
