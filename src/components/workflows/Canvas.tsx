import {
  ReactFlow,
  Handle,
  Position,
  Controls,
  MiniMap,
  Background,
  MarkerType,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CircleCheck, TriangleAlert, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { catalog, type Graph, type Step, type Run, type Wire } from './model';
import { label } from '../auditApi';

type Box = Node<
  { item: Step; status: string; detail: string; selected: boolean; select: () => void },
  'box'
>;
export function Glyph({ kind }: { kind: Step['kind'] }) {
  const [Icon, , , , color] = catalog[kind];
  return (
    <span className={'wf-glyph ' + color}>
      <Icon size={17} strokeWidth={2} />
    </span>
  );
}
function Block({ data }: NodeProps<Box>) {
  const { item, status, detail, selected, select } = data;
  const [, name, description] = catalog[item.kind];
  return (
    <div className={'wf-node ' + (selected ? 'chosen' : '')} data-status={status}>
      {item.kind !== 'manual' && <Handle type="target" position={Position.Top} />}
      <button onClick={select} className="wf-node-main">
        <Glyph kind={item.kind} />
        <span>
          <b>{name}</b>
          <small>{description}</small>
        </span>
        <ChevronRight size={14} />
      </button>
      <div className="wf-node-foot">
        <span className="wf-state" data-state={status}>
          {status === 'completed' ? (
            <CircleCheck size={12} />
          ) : status === 'failed' ? (
            <TriangleAlert size={12} />
          ) : (
            <i />
          )}
          {status}
        </span>
        <span>{detail}</span>
      </div>
      {item.kind !== 'summary' && <Handle type="source" position={Position.Bottom} />}
    </div>
  );
}
const nodeTypes = { box: Block };
export function Canvas({
  graph,
  select,
  selected,
  change,
  connect,
  errors,
  run,
  locked,
  busy,
}: {
  graph: Graph;
  select: (id: string) => void;
  selected: string;
  change: (g: Graph, drag?: boolean) => void;
  connect: (e: Wire) => void;
  errors: Record<string, string>;
  run?: Run;
  locked: boolean;
  busy: boolean;
}) {
  const [instance, setInstance] = useState<ReactFlowInstance<Box>>();
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!instance || !canvas.current) return;
    const panel = canvas.current;
    const observer = new ResizeObserver(() => {
      if (panel.clientWidth && panel.clientHeight) {
        void instance.fitView({ padding: 0.16, maxZoom: 1.13 });
      }
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [instance, graph.nodes.length]);
  const nodes: Box[] = graph.nodes.map((n, i) => {
    const execution = run?.steps.find((s) => s.id === n.id);
    const status = errors[n.id]
      ? 'configure'
      : busy
        ? 'queued'
        : execution?.status ||
          ((n.kind === 'filter' && !n.verdict) ||
          (n.kind !== 'manual' && !graph.edges.some((e) => e.target === n.id))
            ? 'configure'
            : 'ready');
    const detail =
      errors[n.id] ||
      (execution
        ? (execution.ms != null ? execution.ms + ' ms · ' : '') +
          execution.trace_ids.length +
          ' records'
        : n.kind === 'load'
          ? (['all', 'external'].includes(n.source) ? 'Import + webhook' : label(n.source)) + ' · ' + n.limit + ' max'
          : n.kind === 'filter'
            ? label(n.verdict || 'Select verdict')
            : 'Step ' + String(i + 1).padStart(2, '0'));
    return {
      id: n.id,
      type: 'box',
      position: { x: n.x, y: n.y },
      width: 246,
      height: 94,
      data: { item: n, status, detail, selected: selected === n.id, select: () => select(n.id) },
    };
  });
  const edges = graph.edges.map((e) => ({
    ...e,
    id: e.source + '>' + e.target,
    style: { stroke: run ? '#409478' : '#8799be', strokeWidth: 1.8 },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: run ? '#409478' : '#8799be',
      width: 16,
      height: 16,
    },
  }));
  return (
    <div className="wf-canvas" ref={canvas}>
      <ReactFlow<Box>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onInit={setInstance}
        fitView
        fitViewOptions={{ padding: 0.16, maxZoom: 1.13 }}
        minZoom={0.2}
        maxZoom={1.8}
        deleteKeyCode={null}
        nodesConnectable={!locked}
        nodesDraggable={!locked}
        onNodeClick={(_, n) => select(n.id)}
        onNodesChange={(cs) => {
          if (locked) return;
          const next = cs.applyTo(nodes);
          if (
            next.some(
              (n, i) =>
                n.position.x !== nodes[i].position.x || n.position.y !== nodes[i].position.y,
            )
          )
            change(
              {
                ...graph,
                nodes: next.map((n) => ({ ...n.data.item, x: n.position.x, y: n.position.y })),
              },
              true,
            );
        }}
        onConnect={(c) => connect({ source: c.source, target: c.target })}
      >
        <Background gap={19} size={1.2} color="#c7cedc" />
        <Controls
          showInteractive={false}
          orientation="horizontal"
          fitViewOptions={{ padding: 0.16, maxZoom: 1.13 }}
        />
        <MiniMap
          style={{ width: 114, height: 78 }}
          pannable
          zoomable
          nodeColor={(n) => (n.id === selected ? '#365bed' : '#b8c5dd')}
          maskColor="rgba(244,246,250,.6)"
        />
      </ReactFlow>
      <div className="wf-maplabel">
        {graph.nodes.length} steps <span>·</span> {graph.edges.length} connections
      </div>
      <button
        className="wf-reframe"
        onClick={() => instance?.fitView({ padding: 0.16, maxZoom: 1.13 })}
      >
        Fit graph
      </button>
    </div>
  );
}
