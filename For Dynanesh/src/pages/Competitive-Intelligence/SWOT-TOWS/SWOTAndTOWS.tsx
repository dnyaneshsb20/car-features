import React, { useState } from 'react';
import type { CompanyKey } from '../../../types/swot_tows';
import { swotData } from '../../../data/swot-tows-data';
import HeaderSection from './HeaderSection';
import SWOTCard from './SwotSection';
import TOWSSection from './TowsSection';


const SWOTAndTOWS: React.FC = () => {
  const [selectedCompany, setSelectedCompany] = useState<CompanyKey>('maruti');
  
  // Type-safe access to the data
  const companyData = swotData[selectedCompany];

  // Handle company change with type safety
  const handleCompanyChange = (company: string) => {
    // Type guard to ensure only valid company keys are accepted
    const validCompanies: CompanyKey[] = ['maruti', 'hyundai', 'toyota', 'mahindra'];
    if (validCompanies.includes(company as CompanyKey)) {
      setSelectedCompany(company as CompanyKey);
    }
  };

  if (!companyData) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-slate-500">No data available for selected company</div>
      </div>
    );
  }

  return (
    <section data-screen="swotNTows" className="screen">
      <div className="bg-white swot-wrapper p-2 h-full">
        <div className="dashboard-container-swot px-2">
          
          <HeaderSection 
            selectedCompany={selectedCompany} 
            onCompanyChange={handleCompanyChange} 
          />

          <div id="contentArea" className="mt-6">
            <div className="swot-grid grid grid-cols-1 md:grid-cols-2 gap-6">
              <SWOTCard type="strengths" items={companyData.strengths} />
              <SWOTCard type="weaknesses" items={companyData.weaknesses} />
              <SWOTCard type="opportunities" items={companyData.opportunities} />
              <SWOTCard type="threats" items={companyData.threats} />
            </div>

            <TOWSSection strategies={companyData.tows} />
          </div>
        </div>
      </div>
    </section>
  );
};


export default SWOTAndTOWS;