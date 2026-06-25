import { Activity, Lightbulb } from 'lucide-react';
import { competitorActionNews, intelligencedBriefNews } from '../../../data/command-center-data';
import CategoryPanel from './CategoryPanel';

const COMPETITOR_CATEGORIES = [
  'Launches & Models',
  'Market Strategy & Expansion',
  'Pricing, Financing & Ownership Benefits',
  'Technology Updates',
];

const INTELLIGENCE_CATEGORIES = [
  'EV & Automotive',
  'Metals & Commodities',
  'Semiconductors & Tech',
  'Energy & Oil',
  'Policy & Regulation',
  'Geopolitics & Trade',
];

export default function CommandCenterScreen() {
  return (
    <div className="h-screen grid grid-cols-1 lg:grid-cols-2 gap-6 overflow-hidden p-6">
      <CategoryPanel
        title="Competitor Actions"
        icon={<Activity className="text-red-600" size={24} />}
        borderColor="red"
        newsData={competitorActionNews}
        categories={COMPETITOR_CATEGORIES}
        defaultCategory=""
      />

      <CategoryPanel
        title="Intelligence Brief"
        icon={<Lightbulb className="text-blue-600" size={24} />}
        borderColor="blue"
        newsData={intelligencedBriefNews}
        categories={INTELLIGENCE_CATEGORIES}
        defaultCategory="All"
      />
    </div>
  );
}