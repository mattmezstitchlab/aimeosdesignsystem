import {useState,type ReactNode} from 'react';
import {ArrowRight,ArrowUpRight,Headphones,RefreshCw,Star} from 'lucide-react';
import {useWorkshop} from '../wedding/context';
import {kindOf,startTrial} from '../capsules/model';
import {focusPart,gatePage,worldPage,type Profile,type Proof} from './data';

function Cite({proof,children}:{proof:Proof;children?:ReactNode}){
  return proof.url?<a className="cite" rel="noopener noreferrer" target="_blank" href={proof.url}>{children||proof.label}<ArrowUpRight aria-hidden="true"/></a>:<span>À documenter</span>;
}
function Evidence({id,entry}:{id:string;entry:Proof}){
  const [status,mark]=useState(''),[date,when]=useState(''),[edit,show]=useState(false);
  const [note,confirm]=useState('');
  const label=entry.label;
  const check=entry.readerError?`Accès du lecteur indisponible · HTTP ${entry.readerError}`:entry.url?'Lien non vérifié':'À documenter';
  return <article className="evidence" id={'preuve-'+id} tabIndex={-1}>
    <div><b>{label}</b><small>{entry.consulted?'Date indiquée par la fiche : '+entry.consulted+' · consultation à confirmer.':'Consultation non renseignée.'}</small>
      {entry.url?<Cite proof={entry}>{entry.url}</Cite>:<small>Aucune URL fournie. Ne figure pas au palmarès.</small>}
    </div>
    <div><span role="status" className="proof-status">{note||check}</span>
      <button className="book-text" aria-expanded={edit} aria-label={'Mettre à jour · '+label} onClick={()=>show(!edit)}><RefreshCw/>Mettre à jour</button></div>
    {edit&&<form className="proof-editor" onSubmit={e=>{
      e.preventDefault();if(!status)return;
      confirm(status+(date?' · '+date.split('-').reverse().join('/'):' · sans date')+' · relevé personnel');show(false);
    }}>
      <p>{entry.url?'Ouvrez la source puis indiquez votre constat. Un clic sur le lien ne vaut pas vérification.':'Source manquante. Seule une nouvelle référence documentée pourra compléter la fiche.'} Ce relevé ne modifie pas la fiche publiée et disparaît en la quittant.</p>
      <label>Constat<select required value={status} onChange={e=>mark(e.target.value)}><option value="">Choisir…</option>{entry.url?<><option>Consulté</option><option>Lien indisponible</option><option>Accès restreint</option><option>Contenu à corriger</option></>:<option>Justificatif à obtenir</option>}<option>À contrôler</option></select></label>
      <label>Date de mon contrôle<input type="date" max={new Date().toISOString().slice(0,10)} value={date} onChange={e=>when(e.target.value)}/></label>
      <button className="ink-button" disabled={!status}>Noter pour cette lecture</button>
      <button type="button" className="book-text" onClick={()=>{confirm('');show(false);when('');mark('')}}>Effacer mon relevé</button>
    </form>}
  </article>;
}
export function ProfileView({data:d}:{data:Profile}){
  const {project,sources,trial,setTrial,open,active}=useWorkshop();
  const artist=sources.find(s=>s.demo&&s.id==='sax');
  const proofs=d.proofs;
  const wedding=kindOf(project)==='mariage';
  const point=()=>open(gatePage+'/fiche');
  function other(){open(wedding?'prestataires/saxophoniste':'connexions')}
  function simulate(){
    if(!artist||!active)return;
    setTrial(trial?.source===artist.id&&trial.target===project.id?{...trial,mode:'simulation'}:startTrial(project,artist,'simulation'));
    open('connexion/sax');
  }
  return <>
    <section className="artist-hero">
      <img src={d.photo} alt={d.alt} fetchPriority="high"/>
      <div className="artist-intro">
        <div className="monde-kicker">Lille · Saxophone alto · Mariage</div>
        <h1 tabIndex={-1}>{d.name}</h1>
        {d.intro.map(t=><p key={t}>{t}</p>)}
        <div className="signature-name"><strong>{d.signature}</strong><small>Artiste et fondateur du site AIME® · <button type="button" className="cite" onClick={()=>open('parcours/fondateur/fiche')}>Mon parcours<ArrowUpRight/></button></small></div>
        <button className="artist-rating" onClick={()=>focusPart('temoignages')}>
          <span className="stars" aria-hidden="true">{Array.from({length:5},(_,i)=><Star key={i} fill="currentColor"/>)}</span>
          <span><b>{d.rating}</b> · {d.reviews.length} avis sur Mariages.net</span>
          <small>{d.recommendations} de recommandations sur cette fiche</small>
        </button>
        <div className="artist-actions"><button className="ink-button" onClick={point}>Préparer ma demande <ArrowRight/></button><Cite proof={proofs.youtube}><Headphones/>Écouter</Cite></div>
      </div>
    </section>
    <section id="scenes" tabIndex={-1} className="monde-part">
      <div className="monde-kicker">Le déroulé musical</div><h2>Trois moments pour le saxophone</h2>
      <div className="artist-trio">{d.scenes.map((scene,i)=><article key={scene.name}><small>0{i+1}</small><h3>{scene.name}</h3><p>{scene.text}</p></article>)}</div>
      <div className="music-choice"><div><b>Direction artistique · CIRCLE +</b><small>Les créneaux et les tarifs de la simulation sont fictifs. Aucune prestation n’est réservée.</small></div>
        <div className="artist-actions">{wedding&&active&&artist&&<button className="book-chip" onClick={simulate}>Simuler</button>}
        <button className="book-text" onClick={other}>{wedding?'Choisir un autre saxophoniste':'Rechercher un autre talent'}<ArrowRight/></button></div>
      </div>
    </section>
    <aside className="night-card awards"><div><div className="monde-kicker">Distinctions</div><h2>Zankyou International<br/>Wedding Awards</h2></div>
      <div><strong>2018 <i>/</i> 2019</strong><p>Deux éditions citées par <Cite proof={proofs.scenes}/> et sur le <Cite proof={proofs.profil}>profil de l’artiste</Cite>.</p><button className="book-text" onClick={()=>focusPart('preuve-autre')}>Troisième prix à documenter <ArrowRight/></button></div>
    </aside>
    <section className="monde-part" tabIndex={-1} id="temoignages">
      <div className="monde-kicker">Les mariés racontent</div><h2>Leurs souvenirs</h2>
      <p>Note globale affichée par Mariages.net : <strong>{d.rating}</strong> · {d.reviews.length} avis · {d.recommendations} de recommandations.</p>
      <small>Note publiée, non recalculée. Synthèses et dates de publication reprises de la fiche fournie, sans vérification indépendante.</small>
      <div className="artist-reviews">{d.reviews.map(r=><article key={r.name}>
        <div><b>{r.name}</b><span><Star size={15} fill="currentColor"/>{r.mark}/5</span></div>
        <small>Publié le {r.published} · <button onClick={()=>focusPart('preuve-'+r.source)} aria-label={'Source et mise à jour · '+r.name}>Mariages.net</button></small>
        <p>{r.text}</p>
      </article>)}</div>
      <Cite proof={proofs.avis}>Lire les huit avis originaux sur Mariages.net</Cite>
      <p className="couple-report">Sur <Cite proof={proofs.couple}>leur propre site de mariage</Cite>, un couple souligne aussi la justesse du moment choisi pour entraîner les invités à danser. Ce témoignage distinct ne compte pas dans la note.</p>
    </section>
    <section id="reportages" tabIndex={-1} className="monde-part reports">
      <div><div className="monde-kicker">Le fondateur</div><h2>Dans une rue de Lille</h2><p>En avril 2020, un voisin raconte un concert improvisé pendant le confinement. Des habitants qui se connaissent à peine se retrouvent autour du saxophone.</p><Cite proof={proofs.lille}/></div>
      <div><h3>Deux mariages en images</h3><p>Le photographe Cédric Nicolle cite Matt Mez Sax dans ses reportages.</p><div className="report-list"><Cite proof={proofs.blommerie}/><Cite proof={proofs.aunelle}/></div>
        <div className="artist-actions"><Cite proof={proofs.instagram}/><Cite proof={proofs.youtube}/><Cite proof={proofs.threads}/></div></div>
    </section>
    <section className="monde-part" id="preuves" tabIndex={-1}>
      <div className="monde-kicker">Traçabilité</div><h2>Sources de la fiche</h2>
      <p>Les liens s’ouvrent dans un nouvel onglet. Un refus d’accès du lecteur ne signifie pas que la page est hors ligne. Aucun contrôle automatique en continu. La date des huit avis vient du document fourni, pas d’un contrôle par AIME®.</p>
      {Object.entries(proofs).map(([id,proof])=><Evidence id={id} entry={proof} key={id}/>)}
    </section>
    <section className="night-card end-request">
      <div><div className="monde-kicker">LE MONDE AIME · Point zéro</div><h2>Votre demande de dossier</h2><p>L’association est distincte de l’activité professionnelle du musicien. Ni prestation imposée, ni devis ou paiement partagé. Vous restez libres de choisir vos prestataires.</p></div>
      <div><button className="ink-button" onClick={point}>Préparer ma demande <ArrowRight/></button><button className="book-text" onClick={()=>open(worldPage+'/fiche')}>Découvrir l’association <ArrowUpRight/></button></div>
    </section>
  </>;
}
