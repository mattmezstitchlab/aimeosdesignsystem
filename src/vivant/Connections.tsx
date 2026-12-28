import {useId,useState,type KeyboardEvent} from 'react';
import {ArrowUpRight,ArrowRight,Triangle,Waypoints} from 'lucide-react';
import {Disc} from '../components/Capsule';
import {facets} from '../atelier/prism';
import {useWorkshop} from '../wedding/context';
import {profileOf} from '../capsules/model';
import {edges,examine,layers,keys,through,split,type Layer} from './relations';
import {nameOf,period,validURL,linked,type Chapter,type Founder} from './model';
import {profilePage,worldPage} from '../monde/data';
import {Media} from './Media';

type View={rows:Chapter[];index:number;book?:Founder;reader:boolean;goTo:(n:number)=>void;edit?:()=>void};
const tones={AI:'#76dcee',ME:'#d2b4ff','+':'#a0b9ff'};
function Orbit({current,past,select,selected,row,number}:{current:Map<Layer,string>;past:Set<Layer>;select:(key:Layer)=>void;selected:Layer;row:Chapter;number:number}){
 const marker=useId();
 const point=(i:number,r:number)=>{const a=i*Math.PI/6;return {x:Math.round(r*Math.sin(a)),y:Math.round(-r*Math.cos(a))}};
 // Les entrées représentent des aspects de ce seul chapitre, pas des comptes de tiers.
 const short=(s:string,fallback:string)=>{const text=split(s)[0];return text&&text.length<18?text:fallback};
 const source={AI:short(row.skills,row.services||row.offers.length?'Prestation':'Réalisation'),ME:'Chapitre '+String(number).padStart(2,'0'),'+':short(row.groups||row.people,row.groups?'Collectif':row.people||row.links.length?'Rencontre':'Projet')};
 const inputs=(Object.keys(tones) as (keyof typeof tones)[]).flatMap(group=>{
   const key=Array.from(current.keys()).find(k=>layers[k][0]===group);
   return key?[{group,key}]:[];
 });
 const keypress=(e:KeyboardEvent<SVGGElement>,k:Layer)=>{
  if(['Enter',' '].includes(e.key)){e.preventDefault();select(k)}
  if(!e.key.startsWith('Arrow'))return;
  e.preventDefault();const all=Array.from(e.currentTarget.ownerSVGElement!.querySelectorAll<SVGGElement>('[role=button]'));
  all[(all.indexOf(e.currentTarget)+all.length+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1))%all.length]?.focus();
 };
 return <svg viewBox="-333 -371 666 625" className="life-orbit" role="group" aria-label="Les couches du parcours convergent vers CIRCLE +">
   <defs><linearGradient id={marker+'metal'} x2="0" y2="1"><stop stopColor="#ece5de"/><stop offset=".3" stopColor="#6a768e"/><stop offset="1" stopColor="#323740"/></linearGradient><linearGradient id={marker+'black'} x2="0" y2="1"><stop stopColor="#33343e"/><stop offset="1" stopColor="#0c0d13"/></linearGradient>
   <marker id={marker+'arrow'} viewBox="0 0 8 8" refX="6.8" refY="4" markerWidth="5.2" markerHeight="5.2" orient="auto-start-reverse"><path fill="context-stroke" d="M0 0L8 4 0 8 2 4Z"/></marker>
   <g id={marker+'disc'}><Disc/></g></defs>
   {inputs.map(({group,key},i)=>{
     const x=(i-(inputs.length-1)/2)*218,sign=Math.sign(x),focus=layers[selected][0]===group;
     const route=x?`M${x} -269 C${sign*200} -212 ${sign*187} -182 ${sign*67} -65`:'M0 -269 C-72 -247 -48 -166 -24 -91';
     return <g key={group}>
       <path d={route} fill="none" className="life-ray" pathLength="1" stroke={tones[group]} opacity={focus?1:.31} strokeWidth={focus?3.2:1.8} markerEnd={`url(#${marker}arrow)`}/>
       <g role="button" aria-label={'Explorer · '+source[group]} aria-pressed={focus} tabIndex={0} onClick={()=>select(key)} onKeyDown={e=>keypress(e,key)} transform={`translate(${x} -305)`} textAnchor="middle">
        <text fontSize="18" y="-43" fontWeight="540" fill={focus?tones[group]:'#cad0dc'}>{source[group]}</text>
        <rect x="-88" y="-23" width="176" height="46" rx="23" fill={`url(#${marker}black)`} stroke={focus?tones[group]:`url(#${marker}metal)`} strokeWidth="2.6"/>
        <use href={'#'+marker+'disc'} transform="scale(.192) translate(-588 -380)"/>
        <g fill="#fff" fontSize="17"><text x="-53" y="6">AI</text><text x="52" y="6">ME</text></g>
       </g>
     </g>;
   })}
   {!inputs.length&&<text x="0" y="-289" textAnchor="middle" fontSize="19" fill="#c8c8e0">Liens désactivés</text>}
   <circle r="207" fill="none" stroke="#8c9abb" strokeOpacity=".23" strokeDasharray="1.4 7.63" strokeWidth="9"/>
   <circle r="186" fill="none" stroke="#8187a0" strokeOpacity=".28"/>
   {keys.map((key,i)=>{
     const pt=point(i,186),start=point(i,i===6?118:91),end=point(i,160),label=point(i,221);
     const [g,word]=layers[key],live=current.has(key),on=key===selected&&live,color=tones[g];
     return <g key={key} data-life-layer={key} data-lit={live}>
      {live&&<path className="life-ray" pathLength="1" key={'line-'+key} d={`M${start.x} ${start.y}L${end.x} ${end.y}`} stroke={color} strokeWidth={on?4:2.2} markerEnd={`url(#${marker}arrow)`}/>}
      <g role={live?'button':undefined} tabIndex={live?0:undefined} aria-pressed={live?on:undefined} aria-label={live?g+' · '+word:undefined} onKeyDown={e=>keypress(e,key)} onClick={()=>{if(live)select(key)}}>
       {on&&<circle cx={pt.x} cy={pt.y} r="26" fill="none" stroke={color} strokeOpacity=".4"/>}
       <circle cx={pt.x} cy={pt.y} r="20" fill={on?'#303347':'#141721'} stroke={live?color:past.has(key)?'#7c859a':'#383e4e'} strokeWidth={live?2.6:1.7}/>
       <circle cx={pt.x} cy={pt.y} r={live?8:6} fill={live?color:past.has(key)?'#828aa4':'#3b4051'}/>
       <text fill={live?'#f3f5ff':past.has(key)?'#b2bad0':'#9297a9'} fontSize="16.5" fontWeight={live?'560':'400'} textAnchor={pt.x>125?'start':pt.x< -125?'end':'middle'} x={label.x+(pt.x>125?-6:pt.x< -125?6:0)} y={label.y+5}>{word}</text>
      </g>
     </g>;
   })}
   <use href={'#'+marker+'disc'} transform="scale(.53) translate(-588 -380)"/>
   <text fill="#c8c8e0" y="107" textAnchor="middle" fontSize="11" letterSpacing="2.2">CIRCLE +</text>
 </svg>;
}
export function Citations({row}:{row:Chapter}){
 return <div className="life-citations"><span>{row.origin} · {row.check==='Déclaré'?'Déclaration personnelle':row.check}</span>
   {row.citations.map((r,i)=><div key={i}>{validURL(r.url)?<a href={r.url} rel="noopener noreferrer" target="_blank">{r.label||r.url}<ArrowUpRight/></a>:<span>{r.label}</span>}<small>{r.consulted?'Consultation indiquée : '+r.consulted.split('-').reverse().join('/'):'Consultation non renseignée'}{r.url&&row.check!=='Contrôlé par l’auteur'?' · lien à vérifier':''}</small></div>)}
 </div>;
}
export function Analysis({rows,index,book,reader,edit,goTo}:View){
 const row=rows[index];const {project,open}=useWorkshop();
 const report=examine({...row,docs:row.docs.filter(id=>project.docs.some(d=>d.id===id))},rows.slice(0,index));
 const related=report.related;
 return <div className="life-analysis">
  <div><b>Compétences possibles</b>{report.ideas.length?report.ideas.map(item=><p key={item.label}>{item.label} · mot repéré : « {item.why} »</p>):<p>Pas de piste supplémentaire dans le texte.</p>}
  <small>Lecture locale par mots-clés. L’auteur décide quoi retenir.</small></div>
  <div><b>Justificatifs et points à confirmer</b><p>{row.citations.length} référence{row.citations.length>1?'s':''} · {report.proofs} justificatif{report.proofs>1?'s':''}.</p>{report.gaps.map(t=><p key={t}>{t}</p>)}
   {book&&row.awards&&<p>Deux éditions citées par Scènes de Mariage. Un autre prix reste à documenter.</p>}
   {book&&row.groups==='LE MONDE AIME'&&<p>Présidence déclarée par le fondateur. Compte vérifié et mandat non établis ici.</p>}
   {!book&&!reader&&row.docs.map(id=>{const d=project.docs.find(t=>t.id===id);return d?<button key={id} className="life-ref-button" onClick={()=>open('documents/'+encodeURIComponent(id))}>{d.title} · ME<ArrowUpRight/></button>:<p key={id}>Document lié indisponible.</p>})}
  </div>
  <div><b>Rapprochements à cette étape</b>
   {related.length?related.map(t=><button key={t.other.id} className="life-ref-button" onClick={()=>goTo(rows.indexOf(t.other))}><span>{t.other.title}<small>{t.why}</small></span><ArrowRight/></button>):<p>Aucun rapprochement dans les chapitres précédents autorisés.</p>}
  </div>
  {edit&&<button className="life-ref-button" onClick={edit}>Compléter ce chapitre <ArrowRight/></button>}
 </div>;
}
export function Connections(props:View & {layer?:string}){
 const {index,rows,layer,reader,book,edit,goTo}=props,row=rows[index];
 const {open,project}=useWorkshop();
 const [focus,select]=useState<Layer>(layer as Layer||'parcours');
 const [depth,show]=useState(0);
 const current=edges(row,rows.slice(0,index+1)),past=through(rows,index),chosen=current.has(focus)?focus:current.keys().next().value??'parcours';
 const selectKey=(k:Layer)=>{select(k);show(0)};
 const contacts=rows.slice(0,index+1).filter(v=>linked(v)&&v.id!==row.id&&(row.links.includes(v.id)||v.links.includes(row.id)));
 const offers=book||reader?[]:profileOf(project).offers.filter(o=>row.offers.includes(o.id));
 return <section className="life-universe">
   <div className="life-orbits"><Orbit current={current} past={past.seen} selected={chosen} select={selectKey} row={row} number={index+1}/>
    <div className="life-legend"><span>AI · Talents</span><span>+ · Relations</span><span>ME · Mémoire</span></div>
   </div>
   <div className="life-inspection">
    <div className="life-kicker"><Waypoints/>{period(row)} · {current.size} couche{current.size===1?'':'s'}</div>
    <h1 tabIndex={-1}>{nameOf(row)}</h1>
    {!linked(row)?<><p>Les liens de ce chapitre sont désactivés. Aucune de ses compétences n’alimente les couches.</p>{edit&&<button className="life-ref-button" onClick={edit}>Revoir les autorisations<ArrowRight/></button>}</>:<>
     <div className="life-link-buttons">{keys.filter(k=>current.has(k)).map(k=><button key={k} aria-pressed={chosen===k} onClick={()=>selectKey(k)}>{layers[k][1]}</button>)}</div>
     <div className="life-facets"><span><Triangle/>Prisme</span>{facets.map((f,i)=><button aria-pressed={i===depth} key={f} onClick={()=>show(i)}>{f}</button>)}</div>
     <div className="life-reason" aria-live="polite">
     {depth===0&&<><b>{layers[chosen][0]} · {layers[chosen][1]}</b><p>{chosen==='parcours'?row.story:current.get(chosen)}</p>
       {!!row.skills&&<small>{row.skills}</small>}
       {offers.map(o=><p key={o.id}>Prestation dans AI · {o.name}</p>)}
       {contacts.map(t=><button key={t.id} className="life-ref-button" onClick={()=>goTo(rows.indexOf(t))}>{t.title}<ArrowRight/></button>)}
       {!book&&!reader&&<button className="life-ref-button" onClick={()=>open('couches/'+chosen)}>Ouvrir la couche<ArrowUpRight/></button>}
       {book&&row.groups==='LE MONDE AIME'&&<button className="life-ref-button" onClick={()=>open(worldPage+'/parcours')}>LE MONDE AIME<ArrowUpRight/></button>}
       {book&&row.services&&<button className="life-ref-button" onClick={()=>open(profilePage+'/temoignages')}>Avis sur les prestations de mariage<ArrowUpRight/></button>}
     </>}
     {depth===1&&<Analysis {...props}/>}
     {depth===2&&<><Citations row={row}/><p>{row.story}</p>
       {row.testimony&&<p><b>Témoignage</b> · {row.testimony}</p>}
       {!!row.media.length&&<div className="life-media">{row.media.map((m,i)=><Media item={m} key={row.id+i}/>)}</div>}
       {!book&&!reader&&row.docs.map(k=>{const d=project.docs.find(v=>v.id===k);return d?<button key={k} className="life-ref-button" onClick={()=>open('documents/'+encodeURIComponent(k))}>{d.title} · ME <ArrowUpRight/></button>:<p key={k}>Justificatif retiré de ME.</p>})}
       {book&&row.awards&&<button className="life-ref-button" onClick={()=>open(profilePage+'/temoignages')}>Source des avis · {book.profile.reviews.length} synthèses sur la fiche artiste<ArrowUpRight/></button>}</>}
     {depth===3&&<><b>{book?'Lecture de la référence':reader?'Aperçu de lecture':'Liens autorisés dans cet espace'}</b><p>{book?'Interprétation éditoriale, sans vérification des compétences, prise de contact ou mandat.':reader?'Cette lecture ne contient pas les pièces privées de ME.':row.reader?'Ce chapitre est inclus dans l’aperçu. Aucune mise en ligne.':'Ce chapitre reste hors de la copie de lecture.'}</p>{edit&&<button className="life-ref-button" onClick={edit}>Revoir mes choix<ArrowRight/></button>}</>}
     </div>
    </>}
    <div className="life-cumulative"><b>Au fil des chapitres · {index+1} / {rows.length}</b><p>Compétences · {past.skills.join(' · ')||'Aucune à ce stade'}</p><p>Rencontres et collectifs · {past.partners.join(' · ')||'Aucun à ce stade'}</p></div>
   </div>
 </section>;
}
