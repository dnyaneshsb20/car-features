import React from 'react';
import { BarChart3, ChevronDown } from 'lucide-react'; // Added ChevronDown
import type { CompanyKey, HeaderSectionProps } from '../../../types/swot_tows';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '../../../components/dropdown-menu';

const HeaderSection: React.FC<HeaderSectionProps> = ({ selectedCompany, onCompanyChange }) => {
  const companies: { value: CompanyKey; label: string }[] = [
    { value: 'maruti', label: 'Maruti Suzuki' },
    { value: 'mahindra', label: 'Mahindra & Mahindra' },
    { value: 'hyundai', label: 'Hyundai India' },
    { value: 'toyota', label: 'Toyota India' },
  ];

  const selectedLabel = companies.find(c => c.value === selectedCompany)?.label || '';

  return (
    <div className="header-section flex items-center justify-start p-2">
      <div className="flex items-center gap-3">
        <BarChart3 className="text-primary w-5 h-5" />
        <label className="block text-lg font-black text-slate-400 uppercase tracking-[0.1em]">
          TML SWOT Strategy <span className="text-red-500">VS</span>
        </label>
      </div>
      <div className="ml-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="bg-white border border-slate-300 rounded-lg px-4 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent flex items-center gap-2"
            >
              {selectedLabel || 'Select Company'}
              <ChevronDown className="w-4 h-4 ml-1" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {companies.map((company) => (
              <DropdownMenuItem
                key={company.value}
                onSelect={() => onCompanyChange(company.value)}
                className={selectedCompany === company.value ? 'bg-blue-100 font-bold' : ''}
              >
                {company.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};

export default HeaderSection;