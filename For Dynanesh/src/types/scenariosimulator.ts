export interface ScenarioData {
  summary: string;
  revenueImpact: string;
  supplyChainRisk: 'Low' | 'Medium' | 'High' | 'Critical';
  marketStability: 'Stable' | 'Volatile' | 'Unstable';
  strategies: string[];
  risks: string[];
}

export interface MetricProps {
  label: string;
  value: string;
  type: 'revenue' | 'risk' | 'stability';
}