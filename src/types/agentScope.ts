export type VerdictStatus = 'solved' | 'fake_success' | 'failed' | 'uncertain';
export type DimensionStatus = 'pass' | 'fail' | 'uncertain';

export type StepType =
  | 'user_message'
  | 'doc_lookup'
  | 'tool_call'
  | 'tool_result'
  | 'outcome_record'
  | 'agent_claim'
  | 'final_reply';

export interface TraceStep {
  id: string;
  type: StepType;
  timestamp: string;
  duration_ms: number;
  title: string;
  content: string;
  status: 'ok' | 'error' | 'warning' | 'missing';
  metadata?: Record<string, string | number>;
}

export interface OutcomeRecord {
  resource: string;
  expected_state: string;
  actual_state: string;
  verified: boolean;
}

export interface DimensionEval {
  status: DimensionStatus;
  summary: string;
  evidence: string;
}

export interface EvidenceMismatch {
  claim: string;
  reality: string;
  mismatch: boolean;
}

export interface RootCauseFix {
  cause: string;
  recommended_steps: string[];
  confidence: 'high' | 'medium' | 'uncertain';
}

export interface EvaluationReport {
  verdict: VerdictStatus;
  verdict_reason: string;
  evaluation_method: string;
  dimensions: {
    answer_accuracy: DimensionEval;
    task_completion: DimensionEval;
    role_consistency: DimensionEval;
    communication: DimensionEval;
  };
  metrics: {
    latency_ms: number;
    cost_usd: number;
    tokens_used: number;
  };
  evidence_chain: EvidenceMismatch[];
  root_cause_fix: RootCauseFix;
}

export interface InteractionTrace {
  id: string;
  title: string;
  customer_name: string;
  agent_version: 'v1.0' | 'v2.0';
  created_at: string;
  steps: TraceStep[];
  outcome_record?: OutcomeRecord | null;
  evaluation: EvaluationReport;
}

export interface RegressionTest {
  id: string;
  source_trace_id: string;
  title: string;
  rule_checked: string;
  expected_verdict: VerdictStatus;
  status_v1: 'fail' | 'pass';
  status_v2: 'fail' | 'pass';
}

export interface WorkspaceContext {
  company_name: string;
  scenario_summary: string;
  policy_docs: string;
  expected_behavior: string;
  active_guardrails?: string[];
  traces: InteractionTrace[];
  regression_tests: RegressionTest[];
}

export interface CounterfactualReplayResponse {
  before_trace: InteractionTrace;
  after_trace: InteractionTrace;
  learned_rule: string;
  regression_test: RegressionTest;
  active_guardrails: string[];
}

export interface AutoProbeResponse {
  generated_prompts: string[];
  traces: InteractionTrace[];
}
