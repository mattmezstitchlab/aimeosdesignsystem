import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Download,
  KeyRound,
  LockKeyhole,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  useSettings,
  download,
  skill,
  skillCopy,
  plain,
  go,
  selected,
  cleanConfig,
  cleanParams,
} from '../settings';
import { Switch } from '../components/Common';
import {MemoryEntry} from '../vivant/Entry';
import {normalizeWords,wantsMarriageFile} from '../agentic/engine/axes';
import {gatePage} from '../monde/data';
import { AGENT_ORDER } from '../agentic/data/demoWedding';
import {
  createProjectFromBrief,
  exportProjectAsJSON,
} from '../agentic/engine/projectFactory';
import { sealAimeArchive } from '../agentic/services/portableArchive';
import { planIntentLocally } from '../agentic/services/aiClient';
import { buildCollectiveMemoryReport } from '../agentic/engine/collectiveMemory';
import { adapt, restore, ident } from './local';
import { useWorkshop } from './context';
import { toolName } from './presentation';
import { Input } from './Instruments';
import {forDisk,kindOf} from '../capsules/model';
import {Adjustments,Collaborators,Suggestions} from '../capsules/Network';
import {CircleTools,SpaceRow} from '../capsules/Builder';
import {MyPortrait} from '../capsules/Personal';
import {Replay} from '../presentation/Presenter';
function Menu({ to, children }: { to: string; children: ReactNode }) {
  const { open } = useWorkshop();
  return (
    <button className="row-btn" onClick={() => open(to)}>
      {children}
      <ChevronRight className="ml-auto" size={16} />
    </button>
  );
}
function Archive() {
  const { project: p, create, open } = useWorkshop();
  const { notice, cfg, params, change, setParams } = useSettings();
  const [pw, key] = useState(''),
    [err, setErr] = useState(''),
    [pending, wait] = useState(false),
    [restoreCfg, opt] = useState(false);
  const json = () => exportProjectAsJSON({ ...forDisk(p), ...{ configuration: { cfg, params } } });
  async function encrypt() {
    if (pw.length < 8) {
      setErr('Saisissez au moins huit caractères.');
      return;
    }
    wait(true);
    setErr('');
    try {
      download('memoire.aime', await sealAimeArchive(json(), pw), 'application/octet-stream');
      key('');
      notice('Archive chiffrée préparée.');
    } catch {
      setErr('Chiffrement indisponible. Utilisez HTTPS ou localhost.');
    } finally {
      wait(false);
    }
  }
  async function upload(file: File) {
    wait(true);
    setErr('');
    try {
      if (file.size > 32000000) throw Error();
      const { copy, configuration } = await restore(await file.text(), pw);
      if (await create(copy)) {
        if (restoreCfg && configuration?.cfg) {
          change(cleanConfig(configuration.cfg));
          setParams(cleanParams(configuration.params));
        }
        key('');
        notice('Copie restaurée, original conservé.');
        open('projets');
      }
    } catch {
      setErr('Fichier incomplet, format non pris en charge ou phrase incorrecte. Aucun projet remplacé.');
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2>Sauvegarde</h2>
      {p.revision&&<p className="body-copy">
        Gardez une copie complète de « {p.name} » avec ses documents, ses décisions, ses réglages et ses automatismes. L’archive .aime est protégée par votre phrase secrète. Elle ne change pas les données conservées en clair sur cet appareil.
      </p>}
      {!!p.links?.length&&<small>Les horaires et tarifs validés sont inclus. Les autres capsules ne sont pas copiées. Après restauration, réactivez chaque lien dans Capsules.</small>}
      <label className="input">
        Phrase secrète
        <input
          type="password"
          autoComplete="off"
          minLength={8}
          maxLength={256}
          value={pw}
          onChange={(e) => key(e.target.value)}
        />
      </label>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      {p.revision&&<><button className="btn light" disabled={pending} onClick={encrypt}>
        <LockKeyhole />
        Exporter .aime
      </button>
      <button
        className="btn outline"
        onClick={() => {
          if (confirm('Le JSON contient toutes les données du projet en clair. Continuer ?'))
            download('projet-aime.json', json());
        }}
      >
        <Download />
        JSON non chiffré
      </button>
      <hr /></>}
      <h3>Restaurer une copie</h3>
      <p className="body-copy">
        Pour un .aime, saisissez d’abord la phrase ci-dessus. Choisissez une sauvegarde AIME, jusqu’à 32 Mo. L’original ne sera pas remplacé.
      </p>
      <Switch label="Reprendre aussi la configuration" value={restoreCfg} onChange={opt} />
      <label className="input">
        Archive .aime ou JSON
        <input
          disabled={pending}
          type="file"
          accept=".aime,.json"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (f) void upload(f);
            e.currentTarget.value = '';
          }}
        />
      </label>
      {pending && <div role="status">Traitement en cours…</div>}
    </>
  );
}
export default function Controls({page}:{page?:string}) {
  const { cfg, toggle, notice, catalogue } = useSettings();
  const { panel:current, project: p, projects, open, compose, activate, create, save, drop, busy, active,item,demo,circle } = useWorkshop();
  const panel=page??current;
  const [intent, set] = useState(''),
    [query, search] = useState('');
  const s = p.snapshot,
    w = s.wedding;
  const skillId = panel.startsWith('skill-') ? panel.slice(6) : '';
  const selectedSkill = skillId ? skill(skillId) : null;
  function detail() {
    if (selectedSkill) {
      const state = catalogue.find((c) => c.id === skillId);
      return (
        <>
          <div className="eyeline">Compétence · {state?.etat}</div>
          <h2>{selectedSkill.name}</h2>
          <p>{skillCopy(selectedSkill, cfg)}</p>
          <div className="info">{state?.notice}</div>
          {selectedSkill.examples.map((x) => (
            <small key={x}>{plain(x)}</small>
          ))}
          {cfg.chain.includes(skillId) && <Menu to="documents">Notes dans ME</Menu>}
          {skillId === 'create' && <Menu to="atelier">Atelier métiers</Menu>}
          {active && skillId === 'music' && <Menu to="musique">Ma musique</Menu>}
          {active && skillId === 'organize' && <Menu to="planning">Calendrier du jour J</Menu>}
          {active && skillId === 'wedding' && <Menu to="liste">Les douze outils</Menu>}
          <button
            className="btn outline"
            onClick={() => {
              toggle(skillId);
              open('circle');
            }}
          >
            {cfg.chain.includes(skillId) ? 'Retirer cette compétence' : 'Ajouter à mes compétences'}
          </button>
        </>
      );
    }
    switch (panel) {
      case 'ai': {
        const plan = query && active ? planIntentLocally(query, w) : null;
        const matches = query
          ? [
              ...(p.parcours?.entries??[]).filter(e=>e.state==='active'&&e.connect).map(e=>({
                name:'Parcours · '+e.title,body:[e.date,e.place,e.skills,e.work,e.services,e.people,e.groups,e.story,e.awards,e.testimony,...e.citations.map(c=>c.label)].join(' '),to:'parcours/liens',key:e.id,
              })),
              ...p.docs.map((d) => ({ name: d.title, body: d.body, to: 'documents',key:d.id })),
              ...w.guests.map((g) => ({ name: g.name, body: g.dietary, to: 'invites',key:g.id })),
              ...w.memories.map((m) => ({ name: m.title, body: m.author, to: 'souvenirs',key:m.id })),
              ...w.contracts.map((c) => ({ name: c.title, body: c.vendorName, to: 'contrats',key:c.id })),
              ...w.vendors.map(v=>({name:v.name,body:v.contact,to:'prestataires',key:v.id})),
              ...w.timeline.map(e=>({name:e.title,body:e.zone,to:'planning',key:e.id})),
              ...w.music.map(e=>({name:e.title,body:e.performer,to:'musique',key:e.id})),
              ...w.budget.map(l=>({name:l.category,body:l.vendor,to:'budget',key:l.id})),
            ].filter(
              (x) =>
                (active || x.to === 'documents' || x.to==='parcours/liens') &&
                normalizeWords(x.name + ' ' + x.body).includes(normalizeWords(query)),
            )
          : [];
        return (
          <>
            <div className="eyeline">AI · Talents et ressources</div>
            <h2>De quoi avez-vous besoin ?</h2>
            <Menu to="atelier/registre">Registre des capacités</Menu>
            {active&&<Menu to="prestataires">Prestataires{!!w.vendors.length&&' · '+w.vendors.length}</Menu>}
            <button className="row-btn" onClick={()=>go('studio/talents')}>Compétences et prestations <ChevronRight className="ml-auto"/></button>
            <p className="body-copy">Cherchez un talent ou une solution pour votre mariage. La recherche reste sur cet appareil.</p>
            <form
              className="column tight"
              onSubmit={(e) => {
                e.preventDefault();
                if(wantsMarriageFile(intent,kindOf(p)==='mariage'))return open(gatePage);
                if (intent.trim()) search(intent.trim());
              }}
            >
              <textarea
                required
                aria-label="Votre intention"
                value={intent}
                onChange={(e) => set(e.target.value)}
                maxLength={600}
                placeholder="Comment réduire mon budget traiteur ?"
              />
              <button className="btn light" disabled={!intent.trim()}>
                Rechercher et proposer <ArrowRight />
              </button>
            </form>
            {intent.trim()&&<button className="btn outline" onClick={()=>compose(intent)}>Composer une formule avec le + <ArrowRight/></button>}
            {query && (
              <>
                <Suggestions query={query}/>
                <h3>{matches.length?'Dans cette capsule · '+matches.length:'Aucun résultat dans cette capsule'}</h3>
                {matches.slice(0, 10).map((m, i) => (
                  <Menu key={i} to={m.to+'/'+encodeURIComponent(m.key)}>
                    {m.name}
                  </Menu>
                ))}
                {plan ? (
                  <>
                    <div className="info">{plan.summary.replace('Plan local, sans modèle distant. ', '').replace('Aucune action externe n’est exécutée.', 'Rien n’est envoyé.')}</div>
                    {plan.proposedActions.map((a) => (
                      <button
                        key={a.agentId + a.title}
                        className="proposal"
                        onClick={() => open(a.agentId)}
                      >
                        <strong>{plain(a.title)}</strong>
                        <p>{plain(a.detail)}</p>
                        <small>
                          {a.requiresHumanValidation ? 'Validation requise · ' : ''}
                          {toolName(a.agentId)} →
                        </small>
                      </button>
                    ))}
                  </>
                ) : (
                  <Menu to="circle">Activer Mariage pour les propositions</Menu>
                )}
              </>
            )}
            {active&&<>
              {!query&&<Collaborators/>}
              <Menu to="convergence">Solutions</Menu>
              <Menu to="autopilot">Assistance automatique</Menu>
              <Menu to="synapse">Mes expériences</Menu>
            </>}
          </>
        );
      }
      case 'circle':
        return <CircleTools/>;
      case 'projets':
        return (
          <>
            <h2>Mes projets</h2>
            <button className="btn outline" onClick={()=>go('studio/capsules')}>Ma capsule et mes espaces <ArrowRight/></button>
            <p className="body-copy">
              Chaque projet a sa propre mémoire et ses autorisations. L’apparence des cadrans est commune.
            </p>
            {projects.map((c) => (
              <SpaceRow key={c.id} id={c.id}><div className="entry grow">
                <button
                  className="link grow"
                  onClick={() => {
                    activate(c.id);
                    open();
                  }}
                >
                  {p.id === c.id && <Check size={16} />}
                  {c.name}
                </button>
                {projects.length > 1 && (
                  <button
                    className="icon"
                    disabled={busy}
                    onClick={() => drop(c.id)}
                    aria-label={'Supprimer ' + c.name}
                  >
                    <Trash2 />
                  </button>
                )}
              </div></SpaceRow>
            ))}
            <Menu to="genesis">Créer mon mariage</Menu>
            <form
              className="column tight"
              onSubmit={async (e) => {
                e.preventDefault();
                const name = String(new FormData(e.currentTarget).get('name')).trim();
                if (name && (await create(adapt(createProjectFromBrief({ coupleNames: name })))))
                  open('me');
              }}
            >
              <Input label="Projet vierge · noms ou titre" name="name" />
              <button className="btn light">
                <Plus />
                Nouveau projet vierge
              </button>
            </form>
            <details>
              <summary>Modifier le projet ouvert</summary>
              <form
                className="column tight"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const name = String(f.get('name')).trim();
                  const dateLabel = String(f.get('date')).trim();
                  if (!name) return;
                  if (p.locks.includes('planning')||p.locks.includes('logistique'))return notice('Écriture verrouillée dans ME → Autorisations.');
                  void save(
                    {
                      ...p,
                      name,
                      snapshot: {
                        ...s,
                        wedding: {
                          ...w,
                          profile: {
                            ...w.profile,
                            coupleNames: name,
                            dateLabel,
                            dateISO: /^\d{4}-\d\d-\d\d$/.test(dateLabel) ? dateLabel : dateLabel===w.profile.dateLabel ? w.profile.dateISO : '',
                            venue: String(f.get('venue')),
                          },
                        },
                      },
                    },
                    'Projet actualisé.',
                    active ? ['planning', 'logistique'] : [],
                  );
                }}
              >
                <Input name="name" value={p.name} label="Nom" />
                <Input name="date" label="Date ou période" value={w.profile.dateLabel} />
                <Input name="venue" label="Lieu" value={w.profile.venue} />
                <button className="btn light">Enregistrer</button>
              </form>
            </details>
            <button
              className="btn outline"
              disabled={busy}
              onClick={()=>void demo(undefined,'me')}
            >
              Démonstration · Camille & Gabriel
            </button>
            <Menu to="sauvegarde">Restaurer une archive</Menu>
          </>
        );
      case 'documents':
        return (
          <>
            <h2>Documents</h2>
            <p className="body-copy">
              Gardez ici vos notes et vos documents texte. Seul le document choisi dans ME peut être partagé avec vos conditions.
            </p>
            <form
              className="column tight"
              onSubmit={async (e) => {
                e.preventDefault();
                const el = e.currentTarget;
                const f = new FormData(el);
                if (!String(f.get('body')).trim()) {
                  notice('Le document est vide.');
                  return;
                }
                if (
                  await save(
                    {
                      ...p,
                      docs: [
                        {
                          id: ident(),
                          title: String(f.get('title')),
                          body: String(f.get('body')),
                          skill: String(f.get('skill')),
                        },
                        ...p.docs,
                      ],
                    },
                    'Document conservé.',
                  )
                )
                  el.reset();
              }}
            >
              <Input label="Titre" name="title" />
              <label className="input">
                Rattachement
                <select name="skill">
                  <option value="">ME</option>
                  {kindOf(p)==='mariage'&&selected(cfg).map((k) => (
                    <option value={k.id} key={k.id}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="input">
                Contenu
                <textarea required name="body" maxLength={40000} />
              </label>
              <label className="input">
                Lire un fichier texte local (facultatif)
                <input
                  type="file"
                  accept=".txt,.md"
                  onChange={async (e) => {
                    const file = e.target.files?.[0],
                      form = e.target.form!;
                    if (!file) return;
                    if (file.size > 40000 || !file.name.match(/\.(md|txt)$/i))
                      return notice('Texte de 40 ko maximum.');
                    try {
                      (form.elements.namedItem('body') as HTMLTextAreaElement).value = await file.text();
                      (form.elements.namedItem('title') as HTMLInputElement).value = file.name;
                    } catch {
                      notice('Fichier illisible.');
                    }
                  }}
                />
              </label>
              <button className="btn light" disabled={busy}>
                Conserver dans ME
              </button>
            </form>
            {p.docs.slice().sort((a,b)=>Number(b.id===item)-Number(a.id===item)).map((d) => (
              <details key={d.id} open={d.id===item||undefined}>
                <summary>
                  {d.title} · {skill(d.skill || '')?.name || 'ME'}{p.capsule?.publish.includes('contrats')&&p.capsule?.documentId===d.id?' · Partage autorisé':''}
                </summary>
                <p className="whitespace-pre-wrap">{d.body}</p>
                <button className="tag-btn" onClick={() => download('note.txt', d.body, 'text/plain')}>
                  Exporter
                </button>{' '}
                <button
                  className="tag-btn"
                  onClick={() => {
                    if (confirm('Supprimer ce document ?'))
                      void save({ ...p, docs: p.docs.filter((x) => x.id !== d.id) }, 'Document supprimé.');
                  }}
                >
                  Supprimer
                </button>
              </details>
            ))}
          </>
        );
      case 'decisions':
        return (
          <>
            <h2>Décisions</h2>
            <Adjustments/>
            <p className="body-copy">
              Un avis enregistre votre décision. Il ne remplace ni les données du projet ni une signature.
              Rien n’est envoyé.
            </p>
            {!s.validations.length&&!circle.state?.adjustments.length && <div className="info">Aucune décision en attente.</div>}
            {s.validations.slice().sort((a,b)=>Number(b.id===item)-Number(a.id===item)).map((v) => (
              <div key={v.id} className="info">
                <small>{toolName(v.agentId)}{v.simulated?' · Simulation':''}</small>
                <b>{v.payload?.draft?v.title:plain(v.title)}</b>
                <p>{v.payload?.draft?v.description:plain(v.description)}</p>
                <small>{plain(v.impact)}</small>
                {typeof v.payload?.options==='string'&&<p>Options · {v.payload.options}</p>}
                {typeof v.payload?.choice==='string'&&<p>Choix · {v.payload.choice}</p>}
                {v.status==='pending'&&typeof v.payload?.options==='string'?<Menu to={'tableau/decisions/'+encodeURIComponent(v.id)}>Comparer les options et choisir</Menu>:v.status === 'pending' ? (
                  <div className="flex gap-2 mt-3">
                    {(['approved', 'rejected'] as const).map((status) => (
                      <button
                        disabled={!active || busy || p.locks.includes(v.agentId)}
                        className="tag-btn"
                        key={status}
                        onClick={() =>
                          save(
                            {
                              ...p,
                              snapshot: {
                                ...s,
                                validations: s.validations.map((a) =>
                                  a.id === v.id ? { ...a, status } : a,
                                ),
                              },
                            },
                            (status === 'approved' ? 'Accord : ' : 'Refus : ') + v.title,
                            [v.agentId],
                          )
                        }
                      >
                        {status === 'approved' ? 'Approuver' : 'Refuser'}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="accent">{v.status === 'approved' ? 'Approuvé' : 'Refusé'}</p>
                )}
              </div>
            ))}
            {!active && <Menu to="circle">Réactiver Mariage pour décider</Menu>}
          </>
        );
      case 'autorisations':
        return (
          <>
            <h2>Autorisations</h2>
            <p className="body-copy">
              Choisissez les outils modifiables sur cet appareil. Un verrou s’applique aussi aux outils liés et aux automatismes. Il ne protège pas l’accès à votre navigateur.
            </p>
            {AGENT_ORDER.filter(id=>kindOf(p)==='mariage'||['planning','budget','musique','prestataires','logistique','contrats','communication','souvenirs','securite'].includes(id)).map((id) => (
              <div key={id}>
                <Switch
                  label={toolName(id)}
                  value={!p.locks.includes(id)}
                  onChange={(on) =>
                    save(
                      { ...p, locks: on ? p.locks.filter((x) => x !== id) : [...p.locks, id] },
                      'Autorisation mise à jour.',
                    )
                  }
                />
                <details>
                  <summary>Règles d’origine</summary>
                  {s.agents[id].permissions.map((k) => (
                    <p key={k.id}>
                      {plain(k.action)} ·{' '}
                      {k.mode === 'auto' ? 'Interne' : k.mode === 'validation' ? 'Validation' : 'Bloqué'} —{' '}
                      {plain(k.reason)}
                    </p>
                  ))}
                </details>
              </div>
            ))}
            <div className="info">Paiements, signatures et envois : non connectés.</div>
          </>
        );
      case 'sauvegarde':
        return <Archive />;
      case 'memoire': {
        const report = buildCollectiveMemoryReport(s);
        return (
          <>
            <h2>Mémoire et journal</h2>
            <MemoryEntry/>
            {report.issues.map((v) => (
              <button className="row-btn" key={v.id} onClick={() => open(v.agentId)}>
                {plain(v.title)} <ArrowRight />
              </button>
            ))}
            {report.records.map((r) => (
              <div className="list-block" key={r.id}>
                <div>
                  <b>{plain(r.label)}</b>
                  <small>
                    {r.value} ·{' '}
                    {r.validationStatus === 'validated'
                      ? 'Validé'
                      : r.validationStatus === 'assumed'
                        ? 'Hypothèse'
                        : 'À vérifier'}
                  </small>
                  {r.history.length>0&&<details><summary>Modifications</summary>{r.history.map((entry,i)=><small key={i}>{entry.at} · {entry.previousValue} → {entry.newValue}</small>)}</details>}
                </div>
              </div>
            ))}
            <h3>Journal du projet</h3>
            <small>Rejouer affiche uniquement les outils et l’état consignés, sans texte privé ni nouvelle exécution.</small>
            {s.events.map((e) => (
              <p className="body-copy" key={e.id}>
                {e.timestamp} · {e.simulated?'Simulation · ':''}{plain(e.message)}
                <Replay entry={e}/>
              </p>
            ))}
          </>
        );
      }
      default:
        return (
          <>
            <div className="eyeline">ME · Informations et mémoire</div>
            <h2>{p.name}</h2>
            <MyPortrait/>
            <p>
              {w.profile.dateLabel} · {w.profile.venue}
            </p>
            <button className="row-btn" onClick={()=>go('studio/identite')}>Mariés, informations et partages <ChevronRight className="ml-auto"/></button>
            {active&&<Menu to="invites">Invités{!!w.guests.length&&' · '+w.guests.length}</Menu>}
            <Menu to="documents">Documents{!!p.docs.length&&' · '+p.docs.length}</Menu>
            <Menu to="memoire">Mémoire et journal</Menu>
            <MemoryEntry/>
            <Menu to="projets">Mes projets · {projects.length}</Menu>
            {active&&!!s.synapse?.experiences.length&&<Menu to="synapse">Mes expériences · {s.synapse.experiences.length}</Menu>}
            {active&&<Menu to="souvenirs">Souvenirs{!!w.memories.length&&' · '+w.memories.length}</Menu>}
            <Menu to="autorisations">
              <KeyRound />
              Autorisations
            </Menu>
            <Menu to="sauvegarde">Sauvegarde et restauration</Menu>
            <div className="info">
              {p.isDemo
                ? 'Mariage de démonstration. Ses données et ses versements sont des exemples.'
                : 'Conservé dans ce navigateur. Le budget de départ et les premiers horaires sont des propositions.'}
            </div>
          </>
        );
    }
  }
  return <div className="column">{detail()}</div>;
}
