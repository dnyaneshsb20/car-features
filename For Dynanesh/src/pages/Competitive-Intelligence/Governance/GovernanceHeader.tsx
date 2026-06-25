import type { Company } from "../../../types/governance";

interface GovernanceHeaderProps {
  company: Company;
  activeTab: 'board' | 'leadership';
  boardCount: number;
  leadershipCount: number;
  onTabChange: (tab: 'board' | 'leadership') => void;
}

export default function GovernanceHeader({
  company,
  activeTab,
  boardCount,
  leadershipCount,
  onTabChange,
}: GovernanceHeaderProps) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3 bg-white rounded-lg p-2 shadow-sm border border-gray-100">
        <div className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center">
          <img src={company.icon} alt={company.name} className="w-7 h-7 object-contain" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900">{company.name}</h1>
          <p className="text-xs text-gray-600">{company.description}</p>
        </div>
      </div>
      <div className="bg-[#f5f7fa] rounded-md shadow-sm p-0.5 flex mb-3 border border-gray-100">
        <button
          onClick={() => onTabChange('board')}
          className={`flex-1 px-3 py-2 rounded-md font-semibold text-sm transition
            ${activeTab === 'board' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-700 bg-transparent hover:bg-gray-100'}`}
        >
          Board Members({boardCount})
        </button>
        <button
          onClick={() => onTabChange('leadership')}
          className={`flex-1 px-3 py-2 rounded-md font-semibold text-sm transition
            ${activeTab === 'leadership' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-700 bg-transparent hover:bg-gray-100'}`}
        >
          Leadership Members ({leadershipCount})
        </button>
      </div>
    </div>
  );
}