import { useState } from 'react';
import GovernanceSidebar from './GovernanceSidebar';
import GovernanceHeader from './GovernanceHeader';
import MembersGrid from './MembersGrid';
import { governanceData } from '../../../data/governance-data';
import type { CompaniesData } from '../../../types/governance';

const companyIcons: Record<string, string> = {
  TATA: 'https://companieslogo.com/img/orig/TATAMOTORS.NS-1c3e3e90.png?t=1720244494',
  Mahindra: 'https://www.carlogos.org/car-logos/mahindra-logo.png',
  BYD: 'https://companieslogo.com/img/orig/002594.SZ_BIG-d04eb0de.png?t=1745059055',
  HONDA: 'https://www.carlogos.org/car-logos/honda-logo.png',
  Hyundai: 'https://www.carlogos.org/car-logos/hyundai-logo.png',
  Kia: 'https://www.carlogos.org/car-logos/kia-logo.png',
  Toyota: 'https://vectorseek.com/wp-content/uploads/2020/12/Toyota-Logo-Vector-600x600.jpg',
  "Maruti Suzuki": 'https://logoeps.com/wp-content/uploads/2014/01/maruti-suzuki-india-vector-logo.png',
};

const companyDescriptions: Record<string, string> = {
  TATA: 'Automotive and commercial vehicles',
  Mahindra: 'Automotive, farm equipment & more',
  BYD: 'Electric vehicles and batteries',
  HONDA: 'Automobiles and motorcycles',
  Hyundai: 'Passenger cars and SUVs',
  Kia: 'Passenger vehicles, SUVs and electric mobility solutions',
  Toyota: 'Automobiles, hybrid vehicles and mobility solutions',
  'Maruti Suzuki': 'Passenger vehicles and compact cars',
};

export default function Governance() {
  const [currentCompany, setCurrentCompany] = useState('TATA');
  const [activeTab, setActiveTab] = useState<'board' | 'leadership'>('board');

  const data = governanceData;

  const companyData = (data as CompaniesData).companies[currentCompany];
  if (!companyData) return <div className="p-8 text-center">Company not found</div>;

  const rawMembers = activeTab === 'board'
    ? companyData.board_members.members
    : companyData.leadership_team.members;

  const sidebarCompanies = Object.entries(data.companies).map(([key, c]) => ({
    id: key,
    name: c.meta.name,
    icon: companyIcons[key] || '',
    location: c.meta.country,
    description: companyDescriptions[key] || `${c.meta.name} overview`,
  }));

  return (
    <div className="flex min-h-screen bg-gray-50">
      <GovernanceSidebar
        companies={sidebarCompanies}
        currentId={currentCompany}
        onSelect={setCurrentCompany}
      />

      <main className="flex-1">
        <div className="max-w-7xl mx-auto p-4 lg:p-2">
          <GovernanceHeader
            company={{
              id: currentCompany,
              name: companyData.meta.name,
              icon: companyIcons[currentCompany] || '',
              description: companyDescriptions[currentCompany] || '',
              location: companyData.meta.country,
              color: 'blue',
            }}
            activeTab={activeTab}
            boardCount={companyData.board_members.members.length}
            leadershipCount={companyData.leadership_team.members.length}
            onTabChange={setActiveTab}
          />

          <MembersGrid
              members={rawMembers.map(m => ({
              name: m.Name,
              position: m.Position,
              tenure: m.Tenure,
              compensation: m.Compensation,
              ownership: m.Ownership
            }))}
          />
        </div>
      </main>
    </div>
  );
}