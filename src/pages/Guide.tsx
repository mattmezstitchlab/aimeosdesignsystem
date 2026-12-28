import { useEffect, useState, useRef, useMemo, lazy } from 'react';
import { ArrowLeft, BookOpen, Printer, Volume2, Compass, LayoutDashboard, FileJson } from 'lucide-react';
import { Capsule, Diagram, Logo } from '../components/Capsule';
import { Levels, SkillIcon, RouteButton } from '../components/Common';
import Walkthrough from '../guide/Walkthrough';
import { toolName } from '../wedding/presentation';
import {
  useSettings,
  selected,
  skill,
  combos,
  skillCopy,
  LEVELS,
  FINISHES,
  parameters,
  num,
  weddingOn,
  read,
  go,
  guide,
  plain,
  euro,
} from '../settings';
import { AGENT_ORDER } from '../agentic/data/demoWedding';
import { computeExpectedCatering } from '../agentic/engine/calculations';
import { initial, find, type Project } from '../wedding/local';
import {cleanName,kindOf,kinds,profileOf,shares} from '../capsules/model';
import { INSTRUMENT_WORDS } from '../lib/wedding/words';
const Dossier=lazy(()=>import('../guide/Dossier'));

function GuideHeading(){
 const {path}=useSettings();
 return <>
  <h1>Mode d’emploi</h1>
  <div className="segment guide-select" role="group" aria-label="Lectures du mode d’emploi">
    <button aria-pressed={path[1]!=='manuel'&&path[1]!=='dossier'} onClick={()=>go(guide+'/etapes/1')}>Pas à pas</button>
    <button aria-pressed={path[1]==='manuel'} onClick={()=>go(guide+'/manuel')}>Manuel</button>
    <button aria-pressed={path[1]==='dossier'} onClick={()=>go(guide+'/dossier')}>Dossier</button>
  </div>
 </>;
}
export default function Guide() {
  const {path}=useSettings();
  // Le dossier public n’ouvre jamais la fiche privée, même pour imprimer ou exporter.
  return path[1]==='dossier'?<Dossier heading={<GuideHeading/>}/>:<PersonalGuide/>;
}
function PersonalGuide(){
  const { cfg, catalogue, params, speak, reading, path } = useSettings();
  const pages = useRef<HTMLDivElement>(null);
  const practice=path[1]!=='manuel';
  function page(i:number){
    if(practice)go(guide+'/manuel');
    requestAnimationFrame(()=>pages.current?.querySelector('#folio-'+i)?.scrollIntoView({block:'start'}));
  }
  const [record, set] = useState<Project>();
  const [err, failed] = useState(false);
  useEffect(() => {
    const id = read('projet', '');
    if (id)
      void find(id)
        .then(set)
        .catch(() => failed(true));
  }, []);
  const p = useMemo(() => record || initial(), [record]);
  const personal=kindOf(p)!=='mariage',v=profileOf(p);
  const wedding=!personal&&weddingOn(cfg);
  const agreements=(p.links??[]).filter(l=>!l.detached);
  const c = computeExpectedCatering(p.snapshot.wedding);
  const skills = personal?[]:selected(cfg),
    links = personal?[]:combos(cfg);
  const deep = cfg.level === 'ingenierie' || cfg.level === 'approfondir';
  return (
    <main className={'manual shell'+(practice?' dossier lessons':'')}>
      {practice?<Walkthrough personal={personal} heading={<GuideHeading/>} finish={()=>page(0)}/>:<aside className="manual-nav column">
        <RouteButton to="application" style="text-action">
          <ArrowLeft />
          Ma capsule
        </RouteButton>
        <GuideHeading/>
        <p className="body-copy">Édition personnalisée, actualisée avec votre capsule.</p>
        <Levels compact />
        <button className="btn light" onClick={() => window.print()}>
          <Printer />
          Imprimer · PDF A4
        </button>
        <button className="btn outline" onClick={() => speak(pages.current?.innerText || '')}>
          <Volume2 />
          {reading ? 'Arrêter' : 'Lire le manuel'}
        </button>
        <hr />
        <div className="toc">
          {[
            'La capsule',
            'Vue éclatée',
            'Mes compétences',
            'Connexions',
            personal?'Mon cadran':'Douze outils',
            'Mémoire et limites',
          ].map((n, i) => (
            <button
              key={n}
              onClick={() => page(i)}
            >
              <span>{num(i + 1)}</span>
              {n}
            </button>
          ))}
        </div>
        <div className="guide-crosslinks">
          <RouteButton to="application/tableau/projet" style="text-action"><LayoutDashboard/>Tableau de bord</RouteButton>
          <RouteButton to={guide+'/dossier'} style="text-action"><Compass/>Agentic Design System</RouteButton>
          <RouteButton to={guide+'/dossier/demande'} style="text-action"><FileJson/>Préparer une demande IA</RouteButton>
        </div>
      </aside>}
      {err && <small role="alert" className="toast">Projet illisible. Édition sans données personnelles.</small>}
      <div className={'pages'+(practice?' paper-only':'')} ref={pages}>
        <article className="folio cover" id="folio-0">
          <header>
            <Logo />
            <b>A I M E ®</b>
            <span className="ml-auto">MANUEL PERSONNEL</span>
          </header>
          <div>
            <div className="eyeline">Édition · {LEVELS[cfg.level]}</div>
            <h2>
              {personal?'Ma capsule.':'Votre mariage.'}
              <br />
              Tout simplement.
            </h2>
            <p>Guide AI + ME{record?' · '+cleanName(record.name):''}{record?.isDemo?' · Démonstration':''}</p>
          </div>
          <Capsule flat mini={personal} />
          <div>
            <h3>
              {FINISHES[cfg.finish].name} · Rosace {cfg.rosette ? 'active' : 'éteinte'}
            </h3>
            <p>{['AI', ...skills.map((s) => s.name), 'CIRCLE +', 'ME'].join(' → ')}</p>
          </div>
        </article>
        <article className="folio" id="folio-1">
          <header>
            <BookOpen />
            01 · Lire l’objet
          </header>
          <h2>
            Une capsule,
            <br />
            trois commandes.
          </h2>
          <p>
            Renseignez vos compétences une fois dans ME. Dans AI, choisissez lesquelles proposer. CIRCLE + les relie aux besoins de vos projets. Chaque espace garde sa mémoire et ses autorisations.
          </p>
          <h3>Vue éclatée documentaire · CIRCLE +</h3>
          <Diagram />
          <ol>
            {[
              'Anneau extérieur · support en titane envisagé',
              'Lunette interne et fond de cavité',
              'Anneau lumineux · gradient AIME',
              'Rosace tissée · 40 cercles',
              'Commande + · dessin SVG de face',
            ].map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ol>
          <p>
            Décomposition du dessin de secours. Les éléments internes et les boîtiers AI et ME en volume
            sont absents du PDF. Ce schéma n’est pas une notice de montage.
          </p>
          <h3>Naviguer</h3>
          <p>
            À l’accueil, ouvrez AI, + ou ME pour configurer votre capsule. Mes projets permet de créer ou de reprendre un espace. Nouvelle intention prépare un projet. Le tableau de bord et le cadran restent accessibles dans le menu.
          </p>
          <p>Aide et exemples → Pas à pas reprend les 14 chapitres et les 20 exemples de Découvrir. Dossier détaille les vues, les sources et les limites de l’Agentic Design System.</p>
        </article>
        <article className="folio" id="folio-2">
          <header>02 · {personal?kinds[v.kind]:'Compétences numériques'}</header>
          <h2>Mes compétences.</h2>
          {personal?<>
            <h3>Talents déclarés</h3><p>{v.talents.length?v.talents.join(' · ').slice(0,450):'Activez dans AI les compétences de ME que vous souhaitez proposer dans l’annuaire local.'}</p>
            <h3>Prestations et tarifs de référence</h3>
            {v.offers.slice(0,8).map(o=><p key={o.id}>{o.name} · {o.price===null?'Sur demande':euro(o.price)+(o.perGuest?' par personne':'')} · {o.duration} min</p>)}
            {!v.offers.length?<p>Utilisez AI → Formules pour associer des compétences à une prestation.</p>:p.isDemo&&<p>Exemples fictifs, sans devis ni réservation.</p>}
            <h3>Ce que fait AI</h3><p>AI rapproche des mots de votre recherche des talents déclarés dans les fiches. Il ne vérifie ni les qualifications ni les disponibilités. Les méthodes de travail restent privées.</p>
            <h3>Champs ouverts par ME</h3><p>{v.publish.map(f=>shares[f]).join(' · ')||'Aucun champ optionnel.'}</p>
          </>:<>
          <p>
            {skills.length
              ? 'Votre sélection, dans l’ordre de votre capsule.'
              : 'Votre capsule est vierge. Voici les compétences proposées.'}
          </p>
          {(skills.length ? skills : catalogue.map((s) => skill(s.id))).map((s) => (
            <div className="manual-skill" key={s.id}>
              <h3>
                <SkillIcon s={s} />
                {s.name}
                <small>{catalogue.find((x) => x.id === s.id)?.etat}</small>
              </h3>
              <p>{catalogue.find(x=>x.id===s.id)?.notice}</p>
              <small>{deep?skillCopy(s,cfg):'Exemple · '+plain(s.examples[0])}</small>
            </div>
          ))}
          <p>
            Mariage inclut Organisation. Le retirer masque les outils sans effacer vos projets. Les concepts ne sont pas des services actifs et aucune qualification n’est accordée.
          </p>
          </>}
        </article>
        <article className="folio" id="folio-3">
          <header>03 · Connexions</header>
          <h2>Travailler ensemble.</h2>
          <p>Ouvrez + → Connecter une capsule. Chaque capsule rejoint CIRCLE + en bleu. Le cœur distribue les informations autorisées aux outils en violet. Touchez Convergence ou Distribution pour isoler un trajet. Dans Confirmer, validez la collaboration pour créer un accord local.</p>
          <h3>Accords actifs{!!agreements.length&&' · '+agreements.length}</h3>
          <p>{agreements.length?agreements.map(c=>c.name).join(' · ').slice(0,210):'Aucun accord local. Essayez la démo mariage : choisissez Matt Mez Sax et comparez le vin d’honneur et la soirée.'}</p>
          {personal?<>
            <h3>Une identité, plusieurs participations</h3>
            <p>Dans chaque espace, choisissez votre rôle, une formule éventuelle et les informations autorisées par ME. Si la date ou le nombre de repas change, CIRCLE + actualise les seules participations concernées. Aucun nom d’invité n’est transmis.</p>
            <h3>Réviser un accord</h3><p>Pour changer un tarif ou un horaire accepté, sélectionnez la capsule puis Revoyez les partages. Les références aux coordonnées et aux fiches suivent les modifications autorisées de ME. Le bouton Déconnecter retire le lien avec ses postes et ses moments, sauf engagement protégé.</p>
          </>:<>
          {links.length ? (
            links.map((l) => (
              <div key={l.title}>
                <h3>{l.ids.map((i) => skill(i).name).join(' + ')}</h3>
                <p>{plain(l.text)}</p>
              </div>
            ))
          ) : (
            <p>
              Ajoutez des compétences complémentaires. Par exemple, Mariage et Organisation relient les
              préparatifs au cadran Jour J.
            </p>
          )}
          <h3>Automatismes du mariage</h3>
          <p>
            Dans +, décrivez un besoin dans Atelier métiers. Simulez la formule proposée avant de valider. La sélection manuelle reste accessible dans Automatismes.
          </p>
          {wedding ? (
            <>
              <ul>
                {p.formulas.filter(f=>!f.atelier).slice(0, 9).map((f) => (
                  <li key={f.id}>
                    {f.name} · {f.enabled ? 'actif' : 'en pause'}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>
              Mariage est inactif. Vos projets et automatismes restent disponibles après réactivation.
            </p>
          )}
          </>}
        </article>
        <article className="folio" id="folio-4">
          {personal?<>
            <header>04 · Mon cadran</header>
            <h2>Ma journée.</h2>
            <p>Calendrier permet d’ajouter un moment et d’en préciser les contraintes. Journée place vos moments sur 144 graduations de dix minutes. Sélectionnez un arc pour lire ses horaires.</p>
            <h3>Mes engagements</h3><p>Budget additionne les tarifs acceptés. Simuler laisse les montants et les créneaux comptabilisés intacts tant que vous n’avez pas confirmé. Les engagements déjà pris le même jour peuvent signaler une incompatibilité sans révéler les informations privées des autres projets.</p>
            <h3>Dans votre capsule</h3><p>ME conserve vos documents et le journal des changements. Les associations de couches ne donnent aucun droit de lecture aux autres capsules.</p>
            <h3>Dans les cercles</h3><p>Modifiez l’identité et les autorisations dans ME. Décrivez vos prestations et vos ressources dans AI. CIRCLE + relie les fiches locales sans créer de réservation.</p>
          </>:<>
          <header>04 · Ma capsule</header>
          <h2>Douze outils.</h2>
          <p>
            {wedding ? 'Actifs · Mariage' : 'Activez Mariage pour agir'}. Réglages → Affichage permet de choisir le rendu et le niveau de détail. « Et si… » compare vos options. Jour J : 24 heures, 144 graduations. Comparez Prévu, Simulé et Réel. Seuls les débuts que vous notez sont réels.
          </p>
          <div className="manual-grid">
            {AGENT_ORDER.map((id, i) => (
              <div key={id}>
                <h3>
                  {num(i + 1)} · {toolName(id)}{p.locks.includes(id)?' · Lecture seule':''}
                </h3>
                <p>{deep ? plain(p.snapshot.agents[id].role) : INSTRUMENT_WORDS[i][1]}</p>
              </div>
            ))}
          </div>
          <h3>Préparer et décider</h3>
          <p>
            Créer mon mariage propose trois scénarios. Dans AI, Solutions compare les compromis, Assistance automatique prépare les ajustements à valider et Mes expériences garde les pistes retenues.
          </p>
          <h3>Exemple · le traiteur</h3>
          <p>
            {wedding && record
              ? `${c.confirmedCount} confirmés × ${euro(c.unitCost)} = ${euro(c.expectedActual)}. Le changement d’une réponse recalcule cette ligne.`
              : 'Exemple : 100 personnes confirmées à 145 € donnent 14 500 €. Le tarif du projet est modifiable.'}{' '}
            Ce calcul n’ordonne aucun paiement.
          </p>
          </>}
        </article>
        <article className="folio" id="folio-5">
          <header>05 · Confidentialité et caractéristiques</header>
          <h2>
            Votre mémoire.
            <br />
            Vos choix.
          </h2>
          <h3>Accès et sauvegarde</h3>
          <p>
            Vos projets sont séparés et enregistrés en clair sur cet appareil. ME →
            Autorisations empêche la modification des outils choisis. Ce n’est pas un contrôle d’identité. Ne
            partagez pas votre profil de navigateur. Les paramètres de composition sont communs.
          </p>
          <p>
            Dans ME → Sauvegarde, saisissez une phrase de huit caractères ou plus, puis exportez le .aime
            chiffré. Conservez la phrase séparément. Pour restaurer, ressaisissez-la et choisissez l’archive
            : une nouvelle copie s’ouvre. Le JSON est en clair. Effacer les données du navigateur supprime
            la mémoire locale.
          </p>
          <h3>Limites</h3>
          <p>
            Aucun paiement, signature, réservation ni envoi. Les simulations ne sont pas des prévisions
            garanties. Un service d’IA externe n’est pas requis. La voix dépend du navigateur.
          </p>
          <h3>Hypothèses industrielles · {FINISHES[cfg.finish].name}</h3>
          <p>
            La capsule et le bracelet sont des concepts, pas des caractéristiques de produits
            commercialisés. L’extrait 3D s’interrompt pendant la construction de CIRCLE. La vue de repli
            utilise le dessin 2D fourni.
          </p>
          <div className="manual-grid specs">
            {parameters.map(([k, label]) => (
              <p key={k}>
                {label} <b>{params[k]} mm</b>
              </p>
            ))}
          </div>
          {cfg.level === 'ingenierie' && (
            <p>
              Matériau Three.js : métal {FINISHES[cfg.finish].metalness}, rugosité{' '}
              {FINISHES[cfg.finish].roughness}. Seul l’anneau extérieur porte le repère STL.
            </p>
          )}
        </article>
      </div>
    </main>
  );
}
