export type Domain = 'lending' | 'insurance' | 'fintech';

export interface FinancialGoal {
  id: string;
  user_id: string;
  domain: Domain;
  goal_type: string;
  title: string;
  description?: string;
  status: string;
  created_at: string;
}

export interface FinancialContext {
  id: string;
  income?: number;
  savings?: number;
  affordability?: number;
  obligations?: number;
  timeline?: string;
  version: number;
}

export interface Pathway {
  id: string;
  title: string;
  description: string;
  suitability?: string;
  financial_data: {
    principal?: number;
    annual_interest_rate?: number;
    tenure_months?: number;
    monthly_emi?: number;
    total_interest?: number;
    total_payment?: number;
    [key: string]: any;
  };
  pros: string[];
  cons: string[];
  risks: string[];
  assumptions: string[];
  selected: boolean;
}

export interface JourneyStep {
  id: string;
  step_order: number;
  title: string;
  description: string;
  reason?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked' | 'needs_review';
  step_type: 'calculation' | 'document' | 'review' | 'action' | 'general';
  priority: 'low' | 'normal' | 'high' | 'critical';
  required_information?: string[];
  required_documents?: string[];
}

export interface Friction {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  recommended_action: string;
  status: 'open' | 'resolved';
}

export interface JourneyEvent {
  id: string;
  event_type: string;
  description: string;
  created_at: string;
}

export interface GeneratedArtifact {
  id: string;
  artifact_type: string;
  title: string;
  content: string;
  created_at: string;
}

export interface JourneyWorkspace {
  journey: {
    id: string;
    title: string;
    status: string;
    progress: number;
    created_at: string;
  };
  goal: FinancialGoal;
  context: FinancialContext;
  steps: JourneyStep[];
  frictions: Friction[];
  events: JourneyEvent[];
  artifacts: GeneratedArtifact[];
}
