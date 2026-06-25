// types/swot.ts
export interface SWOTData {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
  tows: {
    so: string;
    wo: string;
    st: string;
    wt: string;
  };
}

export interface CompanySWOTData {
  maruti: SWOTData;
  hyundai: SWOTData;
  toyota: SWOTData;
  mahindra: SWOTData;
  // Add index signature for string keys
  [key: string]: SWOTData;
}

// Also create a type for company keys
export type CompanyKey = 'maruti' | 'hyundai' | 'toyota' | 'mahindra';

export interface TowsSectionProps {
  strategies: {
    so: string;
    wo: string;
    st: string;
    wt: string;
  };
}

export interface SwotSectionProps {
  type: 'strengths' | 'weaknesses' | 'opportunities' | 'threats';
  items: string[];
}

export interface HeaderSectionProps {
  selectedCompany: CompanyKey;
  onCompanyChange: (company: CompanyKey) => void;
}