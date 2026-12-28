import { AGENT_ORDER } from '../agentic/data/demoWedding';
import { INSTRUMENT_WORDS } from '../lib/wedding/words';
import { DOMAIN_OWNER_AGENT, traceImpacts } from '../agentic/engine/collectiveMemory';
import type { AgentId, ConvergenceSummary, TimelineEvent } from '../agentic/engine/types';
import type { Project } from './local';

// Seuls les libellés changent. Les clés du projet et des archives restent celles du moteur.
export function toolName(id: AgentId) {
  return id === 'placement' ? 'Tables' : INSTRUMENT_WORDS[AGENT_ORDER.indexOf(id)]?.[0] ?? id;
}
export const isTool = (id: string): id is AgentId => (AGENT_ORDER as string[]).includes(id);
export function linksOf(id: AgentId, p: Project) {
  const domain = (Object.keys(DOMAIN_OWNER_AGENT) as (keyof typeof DOMAIN_OWNER_AGENT)[])
    .find(d => DOMAIN_OWNER_AGENT[d] === id);
  return domain ? traceImpacts(domain, p.formulas) : null;
}
export function stateOf(id: AgentId, p: Project, report: ConvergenceSummary) {
  if (p.locks.includes(id)) return 'locked';
  if (report.priorities.some(x => x.agentId === id && x.kind === 'conflict') ||
    report.predictiveAlerts.some(x => x.agentId === id && x.severity === 'critical')) return 'alert';
  if (p.snapshot.validations.some(x => x.agentId === id && x.status === 'pending')) return 'pending';
  return '';
}
export function dayFocus(events: TimelineEvent[], item: string) {
  return events.find(e => e.id === item) ?? events.find(e => e.id === 'e4') ?? events[0];
}
