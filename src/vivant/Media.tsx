import {useEffect,useRef,type ReactNode} from 'react';
import {Download,X} from 'lucide-react';
import type {Asset} from './model';

export function Sheet({title,close,children,wide=false}:{title:string;close:()=>void;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
   const d=ref.current!,old=document.body.style.overflow;
   document.body.style.overflow='hidden';d.showModal();
   return ()=>{d.close();document.body.style.overflow=old};
 },[]);
 return <dialog aria-label={title} ref={ref} className={'life-sheet'+(wide?' life-wide':'')} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
   <div><div className="life-form-head"><h2>{title}</h2><button type="button" className="life-round" aria-label="Fermer" onClick={close}><X/></button></div>{children}</div>
 </dialog>;
}
export function Media({item:a}:{item:Asset}){
 if(a.data.startsWith('data:application/pdf'))return <a className="life-doc" download="justificatif.pdf" href={a.data}><Download/>{a.name} · PDF privé</a>;
 return <figure>{a.data.startsWith('data:image/')?<img loading="lazy" alt={a.credit||'Illustration du chapitre'} src={a.data}/>:<video controls playsInline preload="metadata" aria-label={a.credit||'Vidéo du chapitre'} src={a.data}/>}{a.credit&&<figcaption>{a.credit}</figcaption>}</figure>;
}
