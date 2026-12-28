import { useState,useEffect,useMemo } from 'react';
import { ArrowRight, ChevronRight, Plus } from 'lucide-react';
import { useWorkshop } from './context';
import { adapt, allowed,formulaWrites } from './local';
import { CONCEPTS, euro, plain, useSettings } from '../settings';
import { toolName } from './presentation';
import {
  composeGenesisPlan,
  buildProjectFromGenesis,
  type GenesisBriefInput,
} from '../agentic/engine/genesisEngine';
import {
  DIGITAL_TWIN_SCENARIOS,
  runDigitalTwinSimulation,
  type DigitalTwinScenarioId,
  type DigitalTwinResult,
} from '../agentic/engine/consequenceSimulator';
import {
  runAimeConvergence,
  type ConvergenceProblemId,
  type ConvergenceRunResult,
} from '../agentic/engine/convergenceEngine';
import { resolveWithSynapse,recordObservedOutcome } from '../agentic/engine/synapseEngine';
import { createInitialAutopilotState, runAutopilotCycle } from '../agentic/engine/autopilotEngine';
import { computeAutopilotGoals } from '../agentic/engine/autopilotEngine';
import {
  buildFormulaFromAgents,
  executeFormula,
  validateFormula,
  type AimeFormula,
} from '../agentic/engine/formulaEngine';
import { AGENT_ORDER } from '../agentic/data/demoWedding';
import { getDefaultOperationalCapability } from '../agentic/engine/capabilities';
import { Input } from './Instruments';
import { Switch } from '../components/Common';
function useImpact(result?:DigitalTwinResult|ConvergenceRunResult|ReturnType<typeof composeGenesisPlan>){
  const {projectImpact}=useWorkshop();
  useEffect(()=>{projectImpact(result?.rosaceSummary??null);return ()=>projectImpact(null)},[result,projectImpact]);
}
function Remarks({ items }: { items: string[] }) {
  return items.length ? (
    <ul className="notes">
      {items.map((v, i) => (
        <li key={i}>{plain(v)}</li>
      ))}
    </ul>
  ) : null;
}
function Genesis() {
  const { create, open, busy } = useWorkshop();
  const [input, change] = useState<GenesisBriefInput>();
  const plan = useMemo(()=>input ? composeGenesisPlan(input) : undefined,[input]);
  useImpact(plan);
  return (
    <>
      <h2>Créer mon mariage</h2>
      <p>
        Parlez-nous de votre journée. Vous pourrez comparer trois propositions avant de choisir.
      </p>
      <form
        className="column"
        onChange={() => change(undefined)}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const v = (n: string) => String(f.get(n) || '').trim();
          change({
            rawIntent: v('brief'),
            coupleNames: v('couple'),
            guestCount: Number(f.get('guests')) || null,
            budgetCap: Number(f.get('cap')) || null,
            dateLabel: v('date'),
            venue: v('venue'),
            ambiance:v('ambiance'),
            musicPrefs:v('music'),
            dietaryPrefs:v('food'),
            accessibility:v('access'),
            familyConstraints:v('family'),
            logisticsNeeds:v('logistics'),
            nonNegotiables:v('imperatives'),
          });
        }}
      >
        <Input name="couple" label="Noms ou titre" />
        <label className="input">
          Vos envies
          <textarea name="brief" placeholder="Un mariage en été, en petit comité…" maxLength={800} />
        </label>
        <div className="two">
          <Input optional name="guests" type="number" step={1} min={1} max={1000} label="Invités prévus" />
          <Input optional type="number" min={1} name="cap" label="Budget (€)" />
          <Input name="date" label="Date ou période" optional />
          <Input name="venue" label="Lieu" optional />
        </div>
        <details>
          <summary>Préciser les contraintes</summary>
          <div className="two">
            <Input name="ambiance" label="Ambiance" optional/>
            <Input name="music" label="Musique" optional/>
            <Input name="food" label="Repas" optional/>
            <Input name="access" label="Accessibilité" optional/>
            <Input name="family" label="Famille" optional/>
            <Input name="logistics" label="Logistique" optional/>
          </div>
          <Input name="imperatives" label="Non négociables, séparés par des virgules" optional/>
        </details>
        <button className="btn light">
          Comparer les scénarios <ArrowRight />
        </button>
      </form>
      {plan && input && (
        <>
          <h3>Vos trois propositions</h3>
          <Remarks items={plan.incompatibilityReasons} />
          <Remarks items={plan.questions.map((a) => a.question)} />
          <details>
            <summary>Relire les données et les hypothèses</summary>
            {plan.fields.map(f=><div key={f.key} className="list-block"><div><b>{f.label}</b><small>{f.value} · {({confirme:'confirmé',deduit:'déduit',manquant:'manquant',propose:'proposé'})[f.status]}</small></div></div>)}
            <p>Les règles locales s’appuient sur des mots-clés. Ce qui n’est pas reconnu doit être précisé par vous.</p>
          </details>
          <small>À la création, l’assistance automatique vérifie vos choix. Rien n’est réservé ni envoyé.</small>
          {plan.scenarios.map((a) => (
            <div key={a.id} className="info">
              <b>
                {a.label} · {euro(a.estimatedTotalEur)}
              </b>
              <p>{a.tagline}</p>
              <small>
                {a.budgetStatus.replaceAll('_',' ')} · {euro(a.perGuestEstimatedEur)} par invité · réserve {euro(a.reserveEur)}
              </small>
              <Remarks items={a.constraints} />
              <details>
                <summary>Hypothèses</summary>
                <Remarks items={a.assumptions} />
                <Remarks items={a.tradeoffs} />
                <p>{plain(a.estimationDisclaimer)}</p>
              </details>
              <button
                className="btn outline mt-3"
                disabled={busy || !a.feasible}
                onClick={async () => {
                  const fresh = adapt(buildProjectFromGenesis(input, a.id));
                  if (await create(fresh)) open('me');
                }}
              >
                Valider et créer ce projet
              </button>
            </div>
          ))}
        </>
      )}
    </>
  );
}
function Twin() {
  const { project, save, open } = useWorkshop();
  const {path}=useSettings();
  const [res, result] = useState<DigitalTwinResult>();
  useImpact(res);
  const [scenarioId, set] = useState<DigitalTwinScenarioId>(path[2]==='weather_plan_b'?'weather_plan_b':'ceremony_delay_120');
  const [guest, target] = useState(project.snapshot.wedding.profile.expectedGuests);
  const current = DIGITAL_TWIN_SCENARIOS.find((x) => x.id === scenarioId);
  return (
    <>
      <h2>Et si…</h2>
      <p>
        Essayez un scénario sur une copie. Votre mariage ne change pas.
      </p>
      {!project.isDemo&&<small>Certains scénarios utilisent des exemples de tarifs, de lieux et d’horaires. Seuls vos contrats font foi.</small>}
      <label className="input">
        Simulation
        <select
          value={scenarioId}
          onChange={(e) => {
            set(e.target.value as DigitalTwinScenarioId);
            result(undefined);
          }}
        >
          {DIGITAL_TWIN_SCENARIOS.map((v) => (
            <option value={v.id} key={v.id}>
              {v.title}
            </option>
          ))}
          <option value="custom">Autre nombre d’invités</option>
        </select>
      </label>
      <small>{current&&plain(current.description)}</small>
      {scenarioId === 'custom' && (
        <label className="input">
          Invités prévus
          <input
            type="number"
            value={guest}
            onChange={(e) => {
              target(+e.target.value);
              result(undefined);
            }}
            min={1}
            max={1000}
          />
        </label>
      )}
      <button
        className="btn light"
        disabled={scenarioId === 'custom' && (!Number.isInteger(guest) || guest < 1 || guest > 1000)}
        onClick={() =>
          result(
            runDigitalTwinSimulation(project.snapshot.wedding, {
              scenarioId,
              ...(scenarioId === 'custom' ? { targetGuestCount: guest } : {}),
            }),
          )
        }
      >
        Simuler <ArrowRight />
      </button>
      {res && (
        <>
          <div className="info">
            <b>{scenarioId==='custom'?'Avec '+guest+' invités':plain(res.title)}</b>
            <p>{plain(res.summary)}</p>
            <small>
              Engagement : {euro(res.economicBefore.committed)} → {euro(res.economicAfter.committed)}
            </small>
          </div>
          <Remarks items={res.incompatibleConstraints} />
          <Remarks items={res.missingInfo} />
          {res.dimensions.map((d, i) => (
            <div className="list-block" key={i}>
              <div>
                <b>
                  {d.dimension} · {d.deltaLabel}
                </b>
                <small>
                  {d.currentValue} → {d.proposedValue}
                </small>
                <small>{plain(d.note)}</small>
              </div>
            </div>
          ))}
          <Remarks items={res.negativeImpacts} />
          <Remarks items={res.positiveImpacts} />
          <h3>À valider</h3>
          <Remarks items={res.requiredDecisions} />
          <button
            className="btn outline"
            onClick={() =>
              save(
                {
                  ...project,
                  docs: [
                    {
                      id: crypto.randomUUID(),
                      title: 'Simulation · ' + plain(res.title),
                      body: [
                        res.summary,
                        ...res.negativeImpacts,
                        ...res.positiveImpacts,
                        ...res.requiredDecisions,
                        ...res.incompatibleConstraints,
                      ].map(plain).join('\n'),
                    },
                    ...project.docs,
                  ],
                },
                'Rapport conservé dans ME.',
              )
            }
          >
            Garder le rapport dans ME
          </button>
          <button className="btn outline" onClick={() => open('convergence')}>
            Comparer les solutions
          </button>
        </>
      )}
    </>
  );
}
function Convergence({ synapse = false }: { synapse?: boolean }) {
  const { project, save, busy, open } = useWorkshop();
  const { snapshot: s } = project;
  const [type, problem] = useState<ConvergenceProblemId>('ceremony_delay_120');
  const [res, set] = useState<ConvergenceRunResult>();
  useImpact(res);
  const [reason, explain] = useState('');
  const [recorded, record] = useState(false);
  const solve = () => {
    record(false);
    if (synapse) {
      const trace = resolveWithSynapse(project.id, s.wedding, s.synapse, type, project.formulas.filter(f=>f.enabled));
      explain(trace.reuseReason);
      set(trace.convergenceResult);
    } else {
      set(runAimeConvergence(s.wedding, type, project.formulas.filter(f=>f.enabled)));
    }
  };
  async function keep() {
    const trace = resolveWithSynapse(project.id, s.wedding, s.synapse, type, project.formulas.filter(f=>f.enabled), {
      capitalizeAs: 'proposition_validee',
      humanValidation: 'approved',
    });
    if (
      await save(
        { ...project, snapshot: { ...s, synapse: trace.nextSynapseState } },
        'Proposition validée et conservée, sans mise en œuvre.',
        trace.convergenceResult.mobilizedAgents,
      )
    )
      record(true);
  }
  return (
    <>
      <h2>{synapse ? 'Mes expériences' : 'Solutions'}</h2>
      <p>
        {synapse
          ? 'Retrouvez les pistes déjà retenues et vérifiez si elles conviennent encore.'
          : 'Comparez plusieurs façons de réagir. Les notes vous aident à choisir, sans décider à votre place.'}
      </p>
      {!project.isDemo&&<small>Les délais, tarifs et contraintes manquants sont des exemples. Vérifiez vos contrats.</small>}
      <label className="input">
        Problème à étudier
        <select
          value={type}
          onChange={(e) => {
            problem(e.target.value as ConvergenceProblemId);
            set(undefined);
            explain('');
          }}
        >
          <option value="ceremony_delay_120">Cérémonie décalée de deux heures</option>
          <option value="two_vendors_unavailable">Deux prestataires indisponibles</option>
          <option value="deficit_3040">Déficit de 3 040 €</option>
        </select>
      </label>
      <button className="btn light" onClick={solve}>
        {synapse ? 'Rechercher et revérifier' : 'Calculer les solutions'} <ArrowRight />
      </button>
      {res && (
        <>
          <div className="info">
            <b>{plain(res.title)}</b>
            <p>{plain(reason)}</p>
            <p>{plain(res.baselineSummary)}</p>
            <small>
              {res.stats.combinationsExplored} combinaisons examinées · {res.stats.combinationsFeasible}{' '}
              faisables
            </small>
          </div>
          {res.businessRuleNote&&<p>{plain(res.businessRuleNote)}</p>}
          <Remarks items={res.impossibilities.map((x) => x.statement + ' ' + x.proof)} />
          {res.solutions.map((sol, i) => (
            <div className="info" key={sol.id}>
              <b>
                {sol.profileLabel} · {sol.score}/100
              </b>
              <p>{plain(sol.title)}</p>
              <small>{{calculable:'Estimation calculée',hypothese:'Hypothèse à vérifier',negociation:'À négocier'}[sol.epistemic]}</small>
              <Remarks items={sol.levers.map((x) => x.label + ' · ' + x.detail)} />
              <details>
                <summary>Contraintes et risques</summary>
                <Remarks items={sol.constraintsVerified} />
                <Remarks items={sol.residualRisks} />
              </details>
              {i === 0 && (
                <button className="btn outline mt-3" disabled={busy || recorded} onClick={keep}>
                  {recorded ? 'Proposition mémorisée' : 'Garder cette piste dans ME'}
                </button>
              )}
            </div>
          ))}
          <small>Garder une piste ne change pas le calendrier et ne confirme pas un résultat.</small>
          <details>
            <summary>Comment les solutions sont calculées</summary>
            <Remarks items={res.phases.map((a) => a.phase + ' · ' + a.summary)} />
            <Remarks items={res.agentConstraints.map((x) => x.constraint)} />
          </details>
        </>
      )}
      {synapse ? (
        <>
          {!!s.synapse?.experiences.length&&<h3>Expériences de ce projet · {s.synapse.experiences.length}</h3>}
          {s.synapse?.experiences.map((x) => (
            <div key={x.id} className="info">
              <b>{plain(x.expectedOutcome)}</b>
              <p>{plain(x.initialSituation)}</p>
              <small>
                {x.status==='failed'?'Résultat divergent · non réutilisable':x.qualification==='reel_verifie'?'Observation déclarée et confirmée par vous':x.qualification === 'proposition_validee' ? 'Proposition validée' : 'Simulation'}
              </small>
              {x.observedOutcome?<><p>{x.observedOutcome}</p><small>{x.outcomeVariance}</small></>:!project.isDemo&&<details>
                <summary>Consigner un résultat observé</summary>
                <p>Uniquement pour un résultat que vous avez constaté hors de l’application. Cette déclaration n’est pas une vérification indépendante.</p>
                <form className="column tight" onSubmit={e=>{
                  e.preventDefault();
                  if(!s.synapse||!confirm('Attestez-vous avoir observé personnellement ce résultat ?'))return;
                  const f=new FormData(e.currentTarget);
                  const synapse=recordObservedOutcome(s.synapse,x.id,String(f.get('outcome')).trim(),String(f.get('difference')).trim(),f.get('match')==='yes');
                  void save({...project,snapshot:{...s,synapse}},'Observation personnelle conservée.',x.mobilizedAgents);
                }}>
                  <Input name="outcome" label="Résultat constaté"/>
                  <Input name="difference" label="Écart avec la proposition"/>
                  <label className="input">Bilan<select name="match" required defaultValue=""><option value="" disabled>Choisir le bilan</option><option value="no">Résultat différent</option><option value="yes">Résultat conforme</option></select></label>
                  <button className="btn outline" disabled={busy}>Enregistrer mon observation</button>
                </form>
              </details>}
            </div>
          ))}
        </>
      ) : (
        <button className="btn outline" onClick={() => open('synapse')}>
          Mes expériences
        </button>
      )}
    </>
  );
}
function Autopilot() {
  const { project, save, busy } = useWorkshop();
  const s = project.snapshot,
    ap = s.autopilot || createInitialAutopilotState();
  const [preview, set] = useState<ReturnType<typeof runAutopilotCycle>>();
  const locked = project.locks.length > 0;
  return (
    <>
      <h2>Assistance automatique</h2>
      <p>Lancez une vérification et relisez les ajustements proposés. Vous choisissez ensuite de les appliquer ou non.</p>
      <Switch
        label="Mettre l’assistance en pause"
        value={ap.paused}
        onChange={(paused) => {
          set(undefined);
          void save(
            { ...project, snapshot: { ...s, autopilot: { ...ap, paused } } },
            paused ? 'Assistance en pause.' : 'Assistance disponible.',
          );
        }}
      />
      {locked && (
        <div className="info">
          Un outil est en lecture seule. Déverrouillez-le avant de lancer une vérification.
        </div>
      )}
      <button
        className="btn light"
        disabled={ap.paused || locked || busy}
        onClick={() =>
          set(
            runAutopilotCycle(structuredClone(s), {
              triggerLabel: 'Contrôle manuel',
              eventKey: 'lecture-' + project.revision,
              formulas: project.formulas.filter((f) => f.enabled),
            }),
          )
        }
      >
        Vérifier mon mariage
      </button>
      {preview && (
        <div className="info">
          <b>{plain(preview.entry.summary)}</b>
          <p>Aucun changement n’est enregistré avant votre accord.</p>
          <details className="mb-3">
            <summary>Voir les vérifications</summary>
            <Remarks items={preview.entry.phases.map((x) => x.phase + ' · ' + x.note)} />
          </details>
          <button
            className="btn outline"
            disabled={busy}
            onClick={async () => {
              if (
                await save(
                  { ...project, snapshot: preview.snapshot },
                  'Ajustements validés.',
                  preview.mobilizedAgents,
                )
              )
                set(undefined);
            }}
          >
            Valider les ajustements
          </button>
        </div>
      )}
      <h3>Objectifs · {ap.totalCycles} vérification{ap.totalCycles!==1?'s':''}</h3>
      {computeAutopilotGoals(s.wedding).map((g) => (
        <div className="list-block" key={g.id}>
          <div>
            <b>{plain(g.label)}</b>
            <small>
              {plain(g.metricLabel)} · {plain(g.targetNote)}
            </small>
          </div>
          <span>{g.progressPct}%</span>
        </div>
      ))}
      {ap.history.map((h) => (
        <details key={h.id}>
          <summary>
            {h.at} · {plain(h.trigger)}
          </summary>
          <p>{plain(h.summary)}</p>
          <Remarks items={h.phases.map((a) => a.note)} />
        </details>
      ))}
    </>
  );
}
function Formulas() {
  const { project, save, busy,draft:agents,order,pickAgent,compositionMode,item,open } = useWorkshop();
  const { notice } = useSettings();
  const [logs, show] = useState<Record<string, string[]>>({});
  const { formulas, snapshot: s } = project;
  async function run(f: AimeFormula, mode: 'live' | 'simulate') {
    if (
      mode === 'live' &&
      (!f.enabled ||
        !allowed(project, formulaWrites(f)) ||
        !confirm('Lancer les calculs de cet automatisme dans votre projet ? Rien ne sera envoyé.'))
    )
      return;
    const out = executeFormula(s, f, mode);
    show({ ...logs, [f.id]: out.logs });
    if (mode === 'live')
      await save(
        {
          ...project,
          snapshot: out.nextSnapshot,
          formulas: formulas.map((x) => (x.id === f.id ? out.updatedFormula : x)),
        },
        out.status === 'blocked' ? 'Automatisme bloqué.' : 'Calcul local enregistré.',
        formulaWrites(f),
      );
  }
  return (
    <>
      <h2>Automatismes</h2>
      <button className="btn light" onClick={()=>open('atelier')}>Composer à partir d’une intention <ArrowRight/></button>
      <p>
        Vous pouvez aussi choisir jusqu’à huit outils du mariage dans l’ordre de votre choix. Essayez avant de valider.
      </p>
      <details onToggle={e=>compositionMode(e.currentTarget.open)}>
        <summary>Composer un automatisme</summary>
        <form
          className="column"
          onSubmit={async (e) => {
            e.preventDefault();
            const el = e.currentTarget,
              f = buildFormulaFromAgents({ name: String(new FormData(el).get('name')), agents });
            const report = validateFormula(f);
            if (!report.valid) {
              notice(plain(report.errors[0]));
              return;
            }
            if (await save({ ...project, formulas: [f, ...formulas] }, 'Automatisme créé.')) {
              el.reset();
              order([]);
              el.closest('details')?.removeAttribute('open');
            }
          }}
        >
          <Input name="name" label="Nom" />
          <p className="tiny">Choisissez les outils sur le cadran ou dans la liste. Un second appui retire une étape.</p>
          <div className="chips">
            {AGENT_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={agents.includes(id)}
                className="tag-btn"
                disabled={
                  !getDefaultOperationalCapability(id) || (!agents.includes(id) && agents.length >= 8)
                }
                onClick={() =>pickAgent(id)}
              >
                {agents.includes(id) ? agents.indexOf(id) + 1 + ' · ' : ''}
                {toolName(id)}
              </button>
            ))}
          </div>
          <button className="btn outline" disabled={!agents.length}>
            <Plus />
            Créer l’automatisme
          </button>
        </form>
      </details>
      {formulas.filter(f=>!f.atelier).sort((a,b)=>Number(b.id===item)-Number(a.id===item)).map((f) => {
        const check = validateFormula(f);
        return (
          <details key={f.id} open={item===f.id||undefined}>
            <summary>{f.name}</summary>
            <p>{plain(f.description)}</p>
            <Switch
              label="Activé"
              value={f.enabled}
              onChange={(enabled) =>
                save(
                  { ...project, formulas: formulas.map((x) => (x.id === f.id ? { ...x, enabled } : x)) },
                  'Automatisme actualisé.',
                )
              }
            />
            <p>{f.agents.map(toolName).join(' → ')}</p>
            <small>Pour les étapes non disponibles, seul le budget est relu. Aucun envoi ni paiement.</small>
            <Remarks items={[...check.errors, ...check.warnings]} />
            <div className="chips">
              <button disabled={busy} className="tag-btn" onClick={() => run(f, 'simulate')}>
                Simuler
              </button>
              <button
                disabled={busy || !f.enabled || !check.valid || !allowed(project, formulaWrites(f))}
                className="tag-btn"
                onClick={() => run(f, 'live')}
              >
                Calculs locaux
              </button>
              {f.origin === 'composee' && (
                <button
                  className="tag-btn"
                  onClick={() => {
                    if (confirm('Supprimer cet automatisme ?'))
                      void save(
                        { ...project, formulas: formulas.filter((k) => k.id !== f.id) },
                        'Automatisme supprimé.',
                      );
                  }}
                >
                  Supprimer
                </button>
              )}
            </div>
            <Remarks items={logs[f.id] || []} />
            <small>
              {f.runCount} exécution{f.runCount!==1?'s':''} · {plain(f.history[0]?.summary||'')}
            </small>
          </details>
        );
      })}
    </>
  );
}
export default function Engines() {
  const { panel, open, active } = useWorkshop();
  return (
    <div className="column">
      {panel === 'genesis' ? (
        <Genesis />
      ) : panel === 'jumeau' ? (
        <Twin />
      ) : panel === 'convergence' || panel === 'synapse' ? (
        <Convergence synapse={panel === 'synapse'} />
      ) : panel === 'autopilot' ? (
        <Autopilot />
      ) : panel === 'formules' ? (
        <Formulas />
      ) : (
        <>
          <h2>Solutions</h2>
          <p>
            {active
              ? 'Testez vos idées et choisissez celles que vous souhaitez garder.'
              : 'Activez la compétence Mariage pour accéder à ces aides.'}
          </p>
          {CONCEPTS.map((name, i) => (
            <button
              key={name}
              className="row-btn"
              onClick={() => open(['genesis', 'jumeau', 'convergence', 'autopilot', 'synapse'][i])}
            >
              {name==='Jumeau numérique'?'Et si…':name==='Synapse'?'Mes expériences':plain(name)}
              <ChevronRight size={16} className="ml-auto" />
            </button>
          ))}
        </>
      )}
    </div>
  );
}
