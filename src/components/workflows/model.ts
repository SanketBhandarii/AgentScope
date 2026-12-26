import {
  MousePointer2,
  Database,
  ListFilter,
  Wrench,
  ShieldCheck,
  BookOpenCheck,
  ChartNoAxesColumn,
  ClipboardList,
} from 'lucide-react';
import { api } from '../auditApi';

export const catalog = {
  manual: [MousePointer2, 'Manual trigger', 'Start on demand', 'Trigger', 'violet'],
  load: [Database, 'Load interactions', 'Select source and sample', 'Input', 'blue'],
  filter: [ListFilter, 'Filter verdict', 'Keep matching records', 'Logic', 'amber'],
  promises: [ShieldCheck, 'Verify promises', 'Match claims to outcomes', 'Analysis', 'green'],
  tools: [Wrench, 'Tool evidence', 'Count tool result states', 'Analysis', 'orange'],
  grounding: [BookOpenCheck, 'Policy grounding', 'Review documented claims', 'Analysis', 'violet'],
  quality: [ChartNoAxesColumn, 'Quality checks', 'Read evaluation results', 'Analysis', 'blue'],
  summary: [ClipboardList, 'Run summary', 'Combine verdicts by trace', 'Output', 'teal'],
} as const;
export type Kind = keyof typeof catalog;
export const kinds = Object.keys(catalog) as Kind[];
export type Step = {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  source: string;
  agent: string;
  limit: number;
  verdict: string | null;
  dimension: string;
};
export type Wire = { source: string; target: string };
export type Graph = {
  name: string;
  description: string;
  schema_version: 1;
  archived: boolean;
  nodes: Step[];
  edges: Wire[];
};
export type Definition = { id: string; revision: number; graph: Graph; updated: string };
export type Execution = {
  id: string;
  started: string;
  ended?: string;
  status: string;
  ms?: number;
  inputs: string[];
  output: Record<string, unknown>;
  trace_ids: string[];
  message?: string;
  error?: string;
};
export type Run = {
  id: string;
  workflow_id: string;
  graph: Graph;
  revision: number;
  mode: string;
  started: string;
  ended: string;
  ms: number;
  processed: number;
  steps: Execution[];
  status: string;
  verdicts: Record<string, number>;
};
export const step = (kind: Kind, x: number, y: number, id: string = kind): Step => ({
  kind,
  id,
  x,
  y,
  source: 'external',
  agent: '',
  limit: 25,
  verdict: null,
  dimension: 'all',
});
export const starter: Graph = {
  name: 'Interaction reliability',
  description: 'Check customer promises and evaluation evidence across recent interactions.',
  schema_version: 1,
  archived: false,
  nodes: [
    step('manual', 150, 0),
    step('load', 150, 150),
    step('promises', 0, 313),
    step('quality', 300, 313),
    step('summary', 150, 476),
  ],
  edges: [
    ['manual', 'load'],
    ['load', 'promises'],
    ['load', 'quality'],
    ['promises', 'summary'],
    ['quality', 'summary'],
  ].map(([source, target]) => ({ source, target })),
};
export function connectionError(g: Graph, wire: Wire) {
  const { source, target } = wire;
  const a = g.nodes.find((n) => n.id === source),
    b = g.nodes.find((n) => n.id === target);
  if (!a || !b || source === target || a.kind === 'summary' || b.kind === 'manual')
    return 'Select a different destination with an input port.';
  if ((a.kind === 'manual') !== (b.kind === 'load'))
    return 'Manual triggers connect only to Load interactions. Connect analysis steps after a load.';
  if (g.edges.some((e) => e.target === target && (e.source === source || b.kind !== 'summary')))
    return 'Input already connected. Remove its connection first.';
  const reach = new Set([target]);
  for (const id of reach) for (const e of g.edges) if (e.source === id) reach.add(e.target);
  return reach.has(source) ? 'This would create a cycle. Choose a downstream step.' : '';
}
export const client = {
  list: () => api<Definition[]>('workflows'),
  history: () => api<Run[]>('workflow-runs'),
  validate: (graph: Graph) => api<{ errors: Record<string, string> }>('workflows/validate', graph),
  save: (graph: Graph, def?: Definition) =>
    api<Definition>(
      'workflows' + (def ? '?key=' + def.id + '&revision=' + def.revision : ''),
      graph,
    ),
  remove: (def: Definition) => api('workflows/' + def.id + '/delete?revision=' + def.revision, {}),
  run: (def: Definition, test: boolean) =>
    api<Run>('workflows/' + def.id + '/run?revision=' + def.revision + '&test=' + test, {}),
};
export const stamp = (s: string) => new Date(s).toLocaleString();
