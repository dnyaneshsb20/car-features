import React from 'react';
import AutoIntelligenceDashboard from './AutoIntelligenceDashboard';

// Note: AutoIntelligenceInsightsPanel is already imported and used inside AutoIntelligenceDashboard.
// This AutoIntelligence component serves as the parent wrapper for the entire Auto Intelligence section.

const AutoIntelligence: React.FC = () => {
  return (
    <div className="w-full h-full">
      <AutoIntelligenceDashboard />
    </div>
  );
};

export default AutoIntelligence;
