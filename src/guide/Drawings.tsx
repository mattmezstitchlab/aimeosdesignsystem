import {useMemo,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowDownRight,ArrowUpRight,Check,Clipboard,Download,Eye,FileText,FolderKanban,LockKeyhole,Network,Printer,ShieldCheck,UserRound} from 'lucide-react';
import {AGENT_ORDER} from '../agentic/data/demoWedding';
import {CAPABILITY_REGISTRY as operations,TRANSVERSAL_CAPABILITIES as engines,requiredTools} from '../agentic/engine/capabilities';
import {AIME_COLORS,PILLAR_LABELS} from '../agentic/design/tokens';
import {describeArc,formatMinutes} from '../agentic/engine/radial';
import {agendaFor} from '../capsules/model';
import {dayEvents,dayName,markers,rings} from '../wedding/day';
import {sections} from '../wedding/brief/session';
import {simulate} from '../wedding/brief/engine';
import {toolName} from '../wedding/presentation';
import {checkReference,levels,modules,pilot,pillars,strokes,statuses,rules,url,useLab,agents,polar} from '../design-system/reference';
import {Core,Token,CapsulePlan,Axes,Key} from '../design-system/Ink';
import {Dial,TimeScale} from '../design-system/Dial';
import {Rose} from '../design-system/Graphic';
import {AssemblyView,Stacks} from '../design-system/Assembly';
import {download,kinds,num,useSettings} from '../settings';
import {requestFor,type Notice} from './catalogue';

function Block({label,children}:{label:string;children:ReactNode}){
 return <div className="doc-model"><div className="doc-code">{label}</div>{children}</div>;
}
function Pathway({nodes}:{nodes:Record<string,string>}){
 return <ol className="doc-path">{Object.entries(nodes).map(([key,detail],i)=><li key={key}><span>{num(i+1)}</span><div><b>{key}</b><p>{detail}</p></div></li>)}</ol>;
}
// Même ordonnanceur, angles et trois couronnes que Jour J, uniquement sur la démo.
export function DayStudy(){
 const events=useMemo(()=>markers(dayEvents(pilot,agendaFor(pilot,[pilot]).day,'Prévu',null,undefined,[])),[]);
 const [i,choose]=useState(0);
 const current=events[i].event;
 const title=(event:typeof current)=>formatMinutes(event.startMinutes)+' · '+dayName(event.title);
 return <Block label="Prévu · Mariage de démonstration">
  <svg className="ds-vector doc-day" role="group" aria-label="Les trois couronnes de Jour J" viewBox="-356 -356 712 712">
   <TimeScale labels={false} compact={false}/>
   {Array.from({length:12},(_,h)=>{const p=polar(331,h*30-90);return <text key={h} x={p.x} y={p.y+8} textAnchor="middle" className="ds-code" fontSize="24">{num(h*2)}</text>})}
   <Axes w={265}/>
   {Array.from(new Set(events.map(v=>v.r))).map(r=><circle className="ds-orbital" key={r} r={r}/>)}
   {events.map(({event,a,b,r},j)=>b>a&&<path key={event.id} onClick={()=>choose(j)} d={describeArc(0,0,r,a,b)} className={j===i?'ds-hot ds-actif':'ds-contour'}><title>{title(event)}</title></path>)}
   {events.map(({event,r,angle},j)=>{
    const p=polar(r,angle),on=j===i;
    return <Key key={event.id} pressed={on} label={title(event)} action={()=>choose(j)}>
     <circle cx={p.x} cy={p.y} r="18" className={on?'ds-ring ds-hot ds-actif':'ds-ring ds-contour'} fill="white"/>
     <text textAnchor="middle" x={p.x} y={p.y+7} fontSize="20" fontWeight={on?700:480}>{num(j+1)}</text>
    </Key>;
   })}
   <circle r="112" fill="white"/><text fontSize="42" textAnchor="middle" y="6">{formatMinutes(current.startMinutes)}</text>
   <text fontSize="19" textAnchor="middle" y="41">{toolName(current.ownerAgent)}</text>
  </svg>
  <select aria-label="Moment à examiner" value={i} onChange={e=>choose(+e.target.value)}>{events.map(({event},j)=><option key={event.id} value={j}>{num(j+1)} · {title(event)}</option>)}</select>
  <p className="doc-caption" role="status">{rings[current.ring]} · {current.durationMinutes?current.durationMinutes+' min':'Horaire ponctuel'}{current.fixed?' · Horaire fixe':''}</p>
 </Block>;
}
function Mechanism({kind}:{kind:string}){
 const {agent,pick,inspect}=useLab();
 const [index,setIndex]=useState(0);
 function select(i:number){setIndex(i);inspect?.((kind==='formules'?pilot.formulas:engines)[i].id)}
 if(kind==='agents'){
  const entry=agents[agent];
  return <Block label="Fiche d’un agent">
   <select aria-label="Agent à examiner" value={agent} onChange={e=>pick(AGENT_ORDER[e.currentTarget.selectedIndex])}>{AGENT_ORDER.map(id=><option key={id} value={id}>{toolName(id)}</option>)}</select>
   <div className="doc-contract"><Token id={agent} size={68}/><div><code>{entry.id}</code><p>{PILLAR_LABELS[entry.pillar]} · {entry.index*30}°</p></div></div>
   <p>{entry.role}</p><p className="doc-caption">Dépendances déclarées : {entry.dependencies.map(toolName).join(', ')}.</p>
   <div className="doc-operation">{operations.filter(o=>o.agentId===agent).map(o=><a href={url('capacites',o.id)} key={o.id}><span>{o.name}<small>{statuses[o.status]} · {rules[o.permissionMode]}</small></span><ArrowUpRight/></a>)}</div>
   <a href={url('agents',agent)} className="doc-inline-link">Inspecter cet agent <ArrowUpRight/></a>
  </Block>;
 }
 if(kind==='pictogrammes'){
  return <Block label="Douze instruments · sens horaire">
   <div className="doc-signs">{AGENT_ORDER.map(id=><a key={id} href={url(kind,id)}><Token id={id} size={65}/>{toolName(id)}</a>)}</div>
   <p className="doc-caption">Chaque instrument mène à sa fiche dans le laboratoire.</p>
  </Block>;
 }
 if(kind==='formules'){
  const f=pilot.formulas[index];
  return <Block label="Modèles de référence"><select aria-label="Modèle de formule" value={index} onChange={e=>select(+e.target.value)}>{pilot.formulas.map((v,i)=><option key={v.id} value={i}>{v.name}</option>)}</select>
   <div className="doc-operation">{f.steps.map(s=><a key={s.id} href={url('capacites',s.capabilityId)}><Token id={s.agentId} size={42}/><span>{operations.find(o=>o.id===s.capabilityId)?.name}<small>{s.requiresHumanValidation?'Validation humaine · ':''}{s.capabilityId}</small></span><ArrowUpRight/></a>)}</div>
   <p className="doc-caption">{f.verificationRule}</p></Block>;
 }
 if(kind==='moteurs'){
  const v=engines[index];
  return <Block label="Fonction transverse"><select aria-label="Fonction transverse" value={index} onChange={e=>select(+e.target.value)}>{engines.map((e,i)=><option key={e.id} value={i}>{e.label}</option>)}</select>
   <p>{v.description}</p><hr/><div className="doc-code">Opérations réutilisées</div><div className="doc-engine-list">{v.reusedCapabilityIds.map(k=><a href={url('capacites',k)} key={k}>{k}<ArrowUpRight/></a>)}</div></Block>;
 }
 return <><Dial/><div className="doc-under">{toolName(agent)} · {PILLAR_LABELS[agents[agent].pillar]} <a href={url('agents',agent)}>Fiche agent <ArrowUpRight/></a></div></>;
}
function Request({brief=false,print,notices}:{brief?:boolean;print:boolean;notices:Notice[]}){
 const {path}=useSettings(),{plates,inspect}=useLab();
 const subject=brief&&!print?notices.find(n=>n.id===path[3]&&n.id!=='demande'):undefined;
 const [sheet,choose]=useState(subject?.id??''),[i,pick]=useState(subject?operations.findIndex(o=>subject.id==='capacites'&&o.id===path[4]):0),[goal,set]=useState(''),[status,notify]=useState('');
 const context=notices.find(n=>n.id===sheet);
 const v=operations[i],text=requestFor(v,goal,context,plates.find(p=>p.id===sheet));
 async function copy(){
  try{await navigator.clipboard.writeText(text);notify('Demande copiée.')}
  catch{notify('Copie indisponible. Sélectionnez le texte ou téléchargez le fichier.')}
 }
 return <Block label={brief?'Modèle de demande · sans envoi':'Contrat d’une capacité'}>
  {brief&&!print&&<select aria-label="Planche de référence" value={sheet} onChange={e=>{choose(e.target.value);notify('')}}><option value="">Toutes les interfaces</option>{notices.filter(n=>n.id!=='demande').map(n=><option key={n.id} value={n.id}>{num(n.position)} · {n.nom}</option>)}</select>}
  <select aria-label="Capacité à étudier" value={i} onChange={e=>{const next=+e.target.value;pick(next);if(!brief)inspect?.(operations[next].id);notify('')}}>{brief&&<option value={-1}>Interface seule · sans opération</option>}{operations.map((c,j)=><option key={c.id} value={j}>{toolName(c.agentId)} · {c.name}</option>)}</select>
  {brief?<>
   {!print&&<label>Objectif de conception <small>Facultatif · sans données personnelles</small><textarea value={goal} onChange={e=>{set(e.target.value);notify('')}} maxLength={500} placeholder="Ex. Rendre visible un retard de 10 minutes"/></label>}
   <pre tabIndex={print?undefined:0} aria-label="Demande préparée">{text}</pre>
   {!print&&<div className="doc-tools"><button onClick={copy}><Clipboard/>Copier</button><button onClick={()=>download('aime-demande-'+(v?.id??context?.id??'interface')+'.md',text,'text/markdown;charset=utf-8')}><Download/>Fichier .md</button><small role="status">{status}</small></div>}
  </>:<>
   <div className="doc-contract"><Token id={v.agentId} size={58}/><div><code>{v.id}</code><p>{statuses[v.status]} · {rules[v.permissionMode]}</p></div></div>
   <Pathway nodes={{Entrées:v.inputs.join(' · ')||'Aucune',Conditions:v.conditions.join(' · ')||'Aucune condition supplémentaire',Sorties:v.outputs.join(' · ')||'Aucune'}}/>
   <p className="doc-caption">Outils requis : {requiredTools(v).map(toolName).join(', ')||'aucun'}.</p>
   <a className="doc-inline-link" href={url('capacites',v.id)}>Inspecter la capacité <ArrowUpRight/></a>
  </>}
 </Block>;
}
function Episode(){
 const [change,adjust]=useState(20);
 const initial=pilot.snapshot.wedding.profile.expectedGuests;
 const study=useMemo(()=>simulate(pilot,{type:'guests',value:initial+change}),[initial,change]);
 return <Block label="Et si… · Copie du mariage de démonstration">
  <label>Invités supplémentaires <b>+{change}</b><input type="range" min="1" max="40" step="1" value={change} aria-label="Invités supplémentaires" onChange={e=>adjust(+e.target.value)}/></label>
  <table><thead><tr><th>Repère</th><th>Avant</th><th>Après</th></tr></thead><tbody>{study.rows.map((row,i)=><tr key={i}><td>{row.label}</td><td>{row.before}</td><td>{row.after}</td></tr>)}</tbody></table>
  <p className="doc-caption">{study.affected.map(toolName).join(' · ')}. Aucune modification n’est appliquée.</p>
 </Block>;
}
function SiteMap({board}:{board:boolean}){
 return <Block label={board?'Vue du mariage · six rubriques':'Plan de navigation'}>
  <div className="doc-map"><div className="doc-map-cap"><svg viewBox="-570 -172 1140 344" className="ds-vector" aria-label="Capsule AI + ME"><CapsulePlan/></svg></div>
   <ArrowDown/>
   <a className="doc-map-main" href="#/application/tableau/projet"><FolderKanban/>Tableau de bord<ArrowUpRight/></a>
   <div className="doc-map-grid">{board?Object.entries(sections).map(([id,s],i)=><a href={'#/application/tableau/'+id} key={id}><small>{num(i+1)}</small>{s}</a>):<>
    <a href="#/recit">Découvrir</a><a href="#/application">Ma capsule</a><a href="#/application/atelier">Atelier métiers</a><a href="#/application/parcours">Mémoire vivante</a><a href="#/mode-emploi/manuel">Manuel</a><a href="#/design-system">Design System</a>
   </>}</div>
  </div>
  <p className="doc-caption">{board?'Cadran et Jour J reprennent les données du même mariage.':'Sélectionnez une destination pour l’ouvrir.'}</p>
 </Block>;
}
function Facets({id}:{id:string}){
 const {families}=useLab();
 if(id==='espaces')return <Block label="Une identité · plusieurs espaces"><div className="doc-node"><UserRound/>Ma capsule</div><ArrowDown/><svg viewBox="-205 -186 410 372" aria-label="Participation par CIRCLE +" className="ds-vector doc-hub"><Axes w={197} h={173}/><Core radius={138}/></svg><div className="doc-spaces">{Object.entries(kinds).filter(([id])=>id!=='personnelle').map(([k,v])=><span key={k}>{v}</span>)}</div><p className="doc-caption">L’identité participe à chaque espace avec un rôle et un périmètre distincts.</p></Block>;
 if(id==='atelier')return <Block label="Une demande · deux axes de lecture"><div className="doc-axes">{(['metier','cognition'] as const).map(key=><div key={key}><b>{key==='metier'?'Métiers':'Facultés'}</b>{families.filter(f=>f.axe===key).map(f=><span key={f.id}>{f.nom}</span>)}</div>)}</div><div className="doc-node"><Network/>Un seul registre de capacités</div></Block>;
 if(id==='donnees')return <Block label="Structure d’un projet · clés de référence"><div className="doc-tree"><code>Project</code><div><code>snapshot</code><p>wedding · agents · validations · events</p></div><div><code>capsule · links</code><p>Profil, participations et accords</p></div><div><code>docs · parcours</code><p>Pièces, chapitres et brouillon privé</p></div><div><code>formulas · atelier</code><p>Automatismes et méthodes</p></div><div><code>locks · revision</code><p>Contrôles d’écriture locale</p></div></div></Block>;
 return <Block label="Matrice de lecture et de partage">
   <div className="doc-key"><LockKeyhole/>Privé <ArrowDownRight/><Eye/>Lecture autorisée</div>
   {id==='parcours'?<Pathway nodes={{'Brouillon':'Récit et pièces réservés à cet espace.','Chapitre conservé':'La connexion aux couches et la copie de lecture dépendent de choix séparés.','Copie de lecture':'Seuls les chapitres admis et médias cochés sont repris. Aucun PDF privé.'}}/>:id==='projection'?<Pathway nodes={{Observer:'La démonstration remplace le projet privé.',Connexions:'Les étapes montrent un exemple ou un chemin explicitement choisi.','Jour J':'Les moments autorisés sont présentés sans noms. Les débuts relevés nécessitent un choix distinct.'}}/>:id==='sauvegarde'?<Pathway nodes={{'Archive .aime':'Projet chiffré avec votre phrase secrète.','Sauvegarde JSON':'Données en clair : conservez ce fichier à part.','Configuration JSON':'Composition et cotes du Studio, sans la mémoire du projet.','Manuel personnel':'Document lisible, potentiellement nominatif. Ce PDF ne restaure rien.'}}/>:id==='fiche'?<Pathway nodes={{'Parcours du fondateur':'14 récits accessibles. Distinguer récit personnel et référence citée.','Fiche Matt Mez Sax':'Prestations, reportages et huit avis rattachés à leur source.','Simulation':'Un horaire et un tarif proposés ne confirment aucune disponibilité.'}}/>:<Pathway nodes={{'Résumé fictif':'Relire et corriger le besoin sans coordonnées.','Accord explicite':'Un choix dans la démonstration ne vaut pas mandat.','Dépôt réel bloqué':'Compte, projet et autorité doivent être vérifiés. Pas de validation par un agent.'}}/>}
   <ShieldCheck/>
  </Block>;
}
export function Drawing({note,print,notices}:{note:Notice;print:boolean;notices:Notice[]}){
 const id=note.id;
 if(id==='couches')return <Stacks/>;
 if(id==='capsule')return <AssemblyView/>;
 if(id==='rosace')return <Rose/>;
 if(id==='fondations')return <Block label="Traits et couleurs de référence">
  {Object.entries(strokes).map(([k,[v,label]])=><div className="doc-stroke" key={k}><span>{v.toLocaleString('fr-FR')} px</span><i style={{height:v}}/>{label}</div>)}
  <div className="doc-colors">{pillars.map(k=><span key={k}><i style={{backgroundColor:AIME_COLORS[k]}}/>{PILLAR_LABELS[k]} <code>{AIME_COLORS[k]}</code></span>)}</div>
 </Block>;
 if(id==='navigation'||id==='tableau')return <SiteMap board={id==='tableau'}/>;
 if(id==='essais')return <Episode/>;
 if(id==='jour-j')return <DayStudy/>;
 if(id==='capacites'||id==='demande')return <Request brief={id==='demande'} print={print} notices={notices}/>;
 if(id==='audit')return <Block label="Contrôles du référentiel chargé">{checkReference().map(row=><div className="doc-check" key={row.label}>{row.ok?<Check/>:<ShieldCheck/>}{row.label}<b>{row.ok?row.value:'À vérifier : '+row.value}</b></div>)}<p className="doc-caption">Ces contrôles de structure ne testent pas les parcours. Le relevé des exécutions est dans docs/recette.txt.</p></Block>;
 if(['agents','pictogrammes','cadran','formules','moteurs'].includes(id))return <Mechanism kind={id}/>;
 return <Facets id={id}/>;
}
export function Appendix({id}:{id:string}){
 if(id==='couches')return <div className="doc-layer-key">{modules.map(k=><p key={k}><b>{k}</b> · {levels.filter(l=>l.group===k).map(l=>l.label).join(', ')}</p>)}</div>;
 if(id==='capacites')return <p>{Object.entries(statuses).map(([k,v])=>v+' : '+operations.filter(c=>c.status===k).length).join(' · ')}</p>;
 if(id==='demande')return <p><FileText/> La référence JSON contient les définitions du système. Le fichier Markdown contient votre demande, à relire avant partage.</p>;
 if(id==='sauvegarde')return <p><Printer/> Le dossier technique ne reprend aucune donnée de votre manuel personnel.</p>;
 if(id==='agents')return <p>{AGENT_ORDER.map(id=>`${toolName(id)} (${agents[id].id})`).join(' · ')}</p>;
 if(id==='audit')return <p>Les vérifications de structure sont exécutées ici. Les services à connecter restent bloqués, même si toutes les clés sont valides.</p>;
 return null;
}
