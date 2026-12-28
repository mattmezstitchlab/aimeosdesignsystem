import { lazy, Suspense, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CircleDot,
  Check,
  ChevronRight,
  Download,
  Plus,
  RotateCcw,
  Clock,
  Orbit,
  SlidersHorizontal,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  useSettings,
  FINISHES,
  parameters,
  DEF_PARAMS,
  combos,
  parseConfiguration,
  download,
  go,
  guide,
  selected,
  plain,
  skill,
  weddingOn,
  type Config,
} from '../settings';
import { Chain, Skills, SourceDownload, RouteButton, Switch, Loading, DisplaySettings } from '../components/Common';
import { Capsule, Solo, Diagram } from '../components/Capsule';
import Wheel from '../wedding/Wheel';
import {DayPanel,DaySession,useDayPath} from '../wedding/DayDial';
import { useWorkshop } from '../wedding/context';
import {StepReturn} from '../intention/Path';
import { AtelierLink, Builder, CapsuleButton, CircleTools, StudioBack } from '../capsules/Builder';
import {PersonalButton} from '../capsules/Personal';
import {LayerStage,LayerControls,LayerPanel,useStrata} from '../capsules/Strata';
import {Signature,Explore,DialPanel} from '../capsules/Focus';
import { cleanName, kindOf, profileOf } from '../capsules/model';
const Projection=lazy(()=>import('../wedding/Projection'));
import type { Assembly, Camera } from '../scene/viewer';
import { portal } from '../edition';
const cameras: Record<Camera, string> = {
  front: 'Face',
  '34': '3/4',
  side: 'Profil',
  top: 'Dessus',
  back: 'Dos',
};
const assemblies: Record<Assembly, string> = {
  assembled: 'Assemblé',
  separated: 'Séparé',
  exploded: 'Éclaté',
};
function Variants() {
  const { cfg, change, notice } = useSettings();
  const [enabled, allow] = useState(false),
    [loading, load] = useState(false),
    [entries, set] = useState<(Config & { id: string })[]>([]);
  async function sync(method = 'GET', id?: string) {
    load(true);
    try {
      let credential = localStorage.getItem('aime.vitrine');
      if (!credential) {
        credential = crypto.randomUUID();
        localStorage.setItem('aime.vitrine', credential);
      }
      const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + credential };
      const { chain, finish, rosette } = cfg;
      if (method !== 'GET') {
        const r = await fetch('/api/variantes', {
          method,
          headers,
          body: JSON.stringify({ id, chain, finish, rosette }),
        });
        if (!r.ok) throw Error();
      }
      const r = await fetch('/api/variantes', { headers });
      if (!r.ok) throw Error();
      const j = await r.json();
      if (!Array.isArray(j)) throw Error();
      set(j);
      allow(true);
    } catch {
      notice('Variantes indisponibles. La configuration locale reste intacte.');
    } finally {
      load(false);
    }
  }
  return (
    <div className="column">
      <h3>Variantes de l’aperçu</h3>
      <p className="body-copy">
        Facultatif, hors ZIP. Seuls l’ordre des compétences, la finition et la rosace d’une variante sont
        enregistrés en ligne à votre demande. Aucun projet.
      </p>
      {!enabled ? (
        <button className="btn outline" disabled={loading} onClick={() => sync()}>
          {loading ? 'Lecture…' : 'Accéder aux variantes en ligne'}
        </button>
      ) : (
        <>
          <button className="btn outline" disabled={loading} onClick={() => sync('POST')}>
            <Plus />
            Enregistrer une variante
          </button>
          {entries.map((v, i) => (
            <div key={v.id} className="entry">
              <button
                className="link grow"
                onClick={() => change({ chain: v.chain, finish: v.finish, rosette: v.rosette })}
              >
                {FINISHES[v.finish].name}{!!v.chain.length&&` · ${v.chain.length} compétence${v.chain.length>1?'s':''}`}
              </button>
              <button
                className="icon"
                aria-label={'Actualiser la variante ' + (i + 1)}
                onClick={() => sync('PUT', v.id)}
                disabled={loading}
              >
                <RotateCcw />
              </button>
              <button
                className="icon"
                aria-label={'Supprimer la variante ' + (i + 1)}
                disabled={loading}
                onClick={() => sync('DELETE', v.id)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
function OpenDial(){
  const {project,preview}=useWorkshop();
  const {path}=useSettings();
  const day=useDayPath();
  const target=path[1]==='jour-j'?'application/'+day:preview?'application/connexion/'+preview.link.source:'application';
  return <RouteButton to={target}>{kindOf(project)==='mariage'?'Ouvrir mon mariage':'Ouvrir mon cadran'} <ArrowRight/></RouteButton>;
}
export default function Studio() {
  const { cfg, change, params, setParams, notice, path, pref, gl } = useSettings();
  const {project,preview,active}=useWorkshop();
  const strata=useStrata(),layers=strata.showing;
  const kind=kindOf(project),wedding=kind==='mariage';
  const builder=path[0]==='studio'&&['capsules','nouveau','identite','talents','organisation','connexions','connexion'].includes(path[1]);
  const connecting=path[1]==='connexion'||path[1]==='connexions';
  const day=path[1]==='jour-j'&&active,appearance=path[1]==='apparence';
  const eng = path[0] === 'ingenierie',
    exportsOn = path[1] === 'exports';
  const prepare=path[1]==='preparatifs';
  const [view,setView]=useState<'circle'|'bracelet'|'capsule'>(eng?'circle':'capsule');
  const [asm, setAsm] = useState<Assembly>(eng ? 'exploded' : 'assembled');
  const [cam, setCam] = useState<Camera>(eng ? '34' : 'front');
  const [xray, see] = useState(false),
    [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const radial=connecting||day||prepare||!!strata.dial;
  const advanced=eng||appearance||exportsOn;
  const solo = advanced && (view !== 'capsule' || asm === 'exploded' || eng);
  const webgl = gl && !pref.flat;
  const command=strata.command;
  const simulate=()=>go('studio/'+(preview?'connexion/'+preview.link.source:wedding?'preparatifs':'connexions'));
  const showDay=()=>go('studio/jour-j');
  async function model(fmt: 'STL' | 'GLB') {
    setBusy(true);
    try {
      await (await import('../scene/exports')).exportPart(fmt, cfg, params);
    } catch {
      notice('Export 3D indisponible sur ce navigateur.');
    } finally {
      setBusy(false);
    }
  }
  const pickAssembly = (id: Assembly) => {
    setAsm(id);
    if (id === 'exploded' && cam === 'front') setCam('34');
    if (view === 'bracelet') setView('circle');
  };
  return (
    <DaySession key={project.id} enabled={day}><main className="studio shell">
      <aside className="rail">
        <div className="rail-head">
          <h1>{eng ? 'Modèle 3D' : exportsOn ? 'Exports' : 'Ma capsule'}</h1>
          {eng||exportsOn?<small>{project.name}</small>:<CapsuleButton/>}
        </div>
        <div className="rail-body" key={project.id+path.join('/')+(connecting?preview?'-preview':'':'')}>
          {layers?<>
            <section className="builder-section"><LayerPanel lens={strata}/></section>
            {strata.folded&&<><section>
              <h3>Personnaliser</h3>
              <AtelierLink/>
              <button className="row-btn" onClick={()=>go('studio/apparence')}><CircleDot/><span>Apparence<small>{FINISHES[cfg.finish].name}</small></span><ChevronRight className="ml-auto"/></button>
              <button className="row-btn" onClick={()=>go('studio/talents')}><SlidersHorizontal/>Compétences et prestations<ChevronRight className="ml-auto"/></button>
              <button className="row-btn" onClick={()=>go('studio/organisation')}><Orbit/>Connexions et organisation<ChevronRight className="ml-auto"/></button>
            </section><section>
              <PersonalButton/>
              <RouteButton to="application" style="btn light">Revenir au cadran <ArrowRight/></RouteButton>
            </section></>}
          </>:day?<section className="builder-section"><StudioBack/><DayPanel/></section>:builder?<section className="builder-section">
            <StepReturn/>
            {!strata.dial&&path[1]!=='connexion'&&<StudioBack/>}
            {strata.activeTool?<DialPanel lens={strata}/>:<Builder page={path[1]}/>}
          </section>:eng ? (
            <>
              <section>
                <div className="segment engineering-parts" aria-label="Étude du cœur">
                  <button aria-pressed={view==='circle'} onClick={()=>{setView('circle');pickAssembly('assembled');setCam('front');setZoom(1)}}>Cercle</button>
                  <button aria-pressed={view==='bracelet'} onClick={()=>{setView('bracelet');setAsm('assembled');setCam('34')}}>Bracelet</button>
                </div>
                <div className="split">
                  <h3>Dimensions</h3>
                  <span className="muted tiny">Hypothèses · mm</span>
                </div>
                {parameters.map(([k, n, min, max, step]) => (
                  <label className="range" key={k}>
                    <span>
                      {n}
                      <b>{params[k].toLocaleString('fr-FR')} mm</b>
                    </span>
                    <input
                      type="range"
                      value={params[k]}
                      min={min}
                      max={max}
                      step={step}
                      onChange={(e) => setParams({ ...params, [k]: +e.target.value })}
                    />
                  </label>
                ))}
                <p className="body-copy">
                  Les trois premières cotes pilotent le cœur. Les quatre suivantes sont conservées dans la
                  configuration, sans géométrie correspondante dans le PDF.
                </p>
                {webgl&&<Switch label="Rayons X" value={xray} onChange={see} />}
                <button
                  className="text-action"
                  onClick={() => {
                    setParams(DEF_PARAMS());
                    see(false);
                    setZoom(1);
                    setCam('34');
                  }}
                >
                  <RotateCcw />
                  Rétablir les cotes
                </button>
                <details>
                  <summary>Bracelet et électronique</summary>
                  <p className="body-copy">Le bracelet reprendrait le cœur de votre capsule et vos compétences. Bobine NFC, carte et aimants sont des pistes de conception, pas des fonctions du logiciel. Les volumes manquants du bracelet ne sont pas modélisés.</p>
                </details>
                <RouteButton to="studio/exports">Exports et sauvegardes <Download/></RouteButton>
              </section>
            </>
          ) : exportsOn ? (
            <>
              <section>
                <h3>Votre composition</h3>
                <button
                  className="btn light"
                  onClick={() =>
                    download('AIME-configuration.json', JSON.stringify({ config: cfg, params }, null, 2))
                  }
                >
                  <Download />
                  Configuration JSON
                </button>
                <label className="input">
                  Relire une configuration JSON
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={async (e) => {
                      const file = e.currentTarget.files?.[0];
                      e.currentTarget.value = '';
                      if (!file) return;
                      try {
                        if (file.size > 20000) throw Error();
                        const restored = parseConfiguration(await file.text());
                        if (
                          !confirm(
                            'Remplacer la composition et les cotes actuelles ? Les projets et la mémoire ne changent pas.',
                          )
                        )
                          return;
                        change(restored.config);
                        setParams(restored.params);
                        notice('Configuration rétablie.');
                      } catch {
                        notice('Fichier non reconnu. La configuration reste intacte.');
                      }
                    }}
                  />
                </label>
                <RouteButton to={guide+'/manuel'}>
                  <BookOpen />
                  Manuel personnalisé · PDF
                </RouteButton>
                <RouteButton to="application/sauvegarde">
                  Sauvegarder ma capsule <ArrowRight />
                </RouteButton>
              </section>
              <section>
                <h3>CIRCLE · Extraits 3D</h3>
                <p className="body-copy">
                  Les cinq couches disponibles du cœur en GLB et le seul anneau marqué STL dans la source.
                  Étude visuelle, pas un plan de fabrication.
                </p>
                <button className="btn outline" disabled={busy} onClick={() => model('GLB')}>
                  <Download />
                  Cœur partiel · GLB
                </button>
                <button className="btn outline" disabled={busy} onClick={() => model('STL')}>
                  <Download />
                  Anneau · STL
                </button>
              </section>
              {portal && (
                <>
                  <section>
                    <SourceDownload />
                  </section>
                  <section>
                    <Variants />
                  </section>
                </>
              )}
            </>
          ) : prepare ? (
            <section>
              <StudioBack/>
              <small>{project.name} · {project.isDemo?'Démonstration':'Sur cet appareil'}</small>
              {wedding?<Suspense fallback={<Loading/>}><Projection/></Suspense>:<CircleTools/>}
            </section>
          ) : appearance ? (
              <section>
                <StudioBack/>
                <h2>Apparence</h2>
                <h3>Finition</h3>
                <div className="finish-grid">
                  {Object.entries(FINISHES).map(([k, f]) => (
                    <button
                      key={k}
                      aria-pressed={cfg.finish === k}
                      onClick={() => change({ finish: k as Config['finish'] })}
                    >
                      <i
                        style={{
                          background: `linear-gradient(135deg,white -35%,${f.color},${f.secondary})`,
                        }}
                      />
                      {f.name}
                      {cfg.finish === k && <Check size={14} />}
                    </button>
                  ))}
                </div>
                <Switch
                  label="Rosace lumineuse"
                  value={cfg.rosette}
                  onChange={(rosette) => change({ rosette })}
                />
                <DisplaySettings/>
                <RouteButton to="ingenierie">Réglages avancés <ChevronRight/></RouteButton>
              </section>
          ) : <section><StudioBack/></section>}
              {wedding&&path[1]==='talents'&&(!strata.activeTool||strata.activeTool.key==='mobilisables')&&<><section>
                <div className="split">
                  <h3>Compétences</h3>
                  {!!cfg.chain.length&&<span className="tiny muted">
                    {cfg.chain.length} sélectionnée{cfg.chain.length !== 1 ? 's' : ''}
                  </span>}
                </div>
                <Skills />
                <p className="body-copy">
                  Mariage inclut Organisation. Retirer Organisation désactive aussi Mariage, jamais sa
                  mémoire.
                </p>
              </section>
              <section>
                <Chain />
                {combos(cfg).map((x) => (
                  <div className="combination" key={x.title}>
                    <b>{x.ids.map((y) => skill(y).name).join(' + ')}</b>
                    <p>{plain(x.text)}</p>
                  </div>
                ))}
                {weddingOn(cfg) && (
                  <RouteButton to="application/formules">
                    Mes automatismes <ChevronRight />
                  </RouteButton>
                )}
                <RouteButton to="recit/3" style="btn light">
                  Voir mon récit <ArrowRight />
                </RouteButton>
              </section></>}
          {(eng||exportsOn)&&<section className="rail-note">
            <RouteButton to="application">Revenir au cadran <ArrowRight /></RouteButton>
          </section>}
        </div>
      </aside>
      <section className={'stage'+(radial?' day-stage':layers?' layer-stage':'')}>
        <div className="stage-head navigation-head">
          {(strata.current&&!strata.target||strata.dial)&&<button className="text-action" onClick={strata.overview}><ArrowLeft size={17}/>Mes cercles</button>}
          {layers&&!strata.current&&<span className="eyeline">{strata.folded?'ME · '+(kind==='personnelle'?'Ma capsule':kind==='mariage'?'Le couple':'Identité'):'Choisissez un cercle'}</span>}
          {(layers||strata.dial)&&<Signature lens={strata}/>}
        </div>
        <div
          className={'stage-art'+(radial?' wheel-area':'')}
          onWheel={(e) => {
            if (solo && webgl)
              setZoom((t) => Math.min(1.45, Math.max(0.65, t - Math.sign(e.deltaY) * 0.06)));
          }}
        >
          {layers?<LayerStage lens={strata}/>:radial ? <Wheel navigation={strata}/> : solo ? (
            webgl ? (
              <Solo asm={asm} cam={cam} zoom={zoom} xray={xray} command={!eng&&asm==='assembled'?()=>command('circle'):undefined} />
            ) : asm === 'exploded' ? (
              <Diagram />
            ) : (
              <Solo command={!eng?()=>command('circle'):undefined}/>
            )
          ) : (
            <Capsule kind={kind} asm={advanced?asm:'assembled'} commands={command} />
          )}
        </div>
        <div className="stage-footer">
          {layers?<LayerControls lens={strata}/>:strata.dial?<div className="focus-footer"><Explore lens={strata}/>{strata.dial==='+'&&<OpenDial/>}</div>:radial?<div className="radial-footer">
            <div className="segment dial-modes" role="group" aria-label="Mode du cadran">
              <button aria-pressed={!day&&!prepare&&!connecting} onClick={()=>go('application')}><Orbit/>Ensemble</button>
              <button aria-pressed={prepare||connecting} onClick={simulate}><SlidersHorizontal/>Et si…</button>
              <button aria-pressed={day} disabled={!active} onClick={showDay}><Clock/>{wedding?'Jour J':'Journée'}</button>
            </div>
            {(day||prepare||builder)&&<OpenDial/>}
          </div>:<>
          {solo && webgl && (
            <div className="stage-line">
              <div className="segment">
                {Object.entries(cameras).map(([k, n]) => (
                  <button key={k} aria-pressed={cam === k} onClick={() => setCam(k as Camera)}>
                    {n}
                  </button>
                ))}
              </div>
              <div className="zoom">
                <button
                  className="icon"
                  aria-label="Éloigner"
                  onClick={() => setZoom(Math.max(0.65, zoom - 0.1))}
                >
                  <ZoomOut />
                </button>
                <button
                  className="icon"
                  aria-label="Rapprocher"
                  onClick={() => setZoom(Math.min(1.45, zoom + 0.1))}
                >
                  <ZoomIn />
                </button>
              </div>
            </div>
          )}
          <strong>
            {view === 'bracelet'
              ? 'Bracelet · concept industriel'
              : solo
                ? 'Cercle AIME'
                : cleanName(project.name)}
          </strong>
          <p>
            {view === 'bracelet'
              ? 'Seul le cœur est présent. Le bracelet n’est pas modélisé dans l’extrait.'
              : solo
                ? webgl
                  ? 'Glissez pour pivoter'
                  : 'Vue 2D'
                : FINISHES[cfg.finish].name +
                  ' · ' +
                  (wedding?selected(cfg)
                    .map((s) => s.name)
                    .join(' → ') || 'Configuration initiale':profileOf(project).role||'AI + ME')}
          </p>
          {advanced&&view !== 'bracelet' && (
            <div className="segment assemblies">
              {Object.entries(assemblies).map(([k, name]) => (
                <button key={k} aria-pressed={asm === k} onClick={() => pickAssembly(k as Assembly)}>
                  {name}
                </button>
              ))}
            </div>
          )}
          {advanced&&!eng&&asm==='exploded'&&<button className="text-action" onClick={strata.expandAll}>Explorer les couches <ArrowRight size={15}/></button>}
          </>}
        </div>
      </section>
    </main></DaySession>
  );
}
