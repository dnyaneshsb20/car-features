export type RawMember = {
  Name: string;
  Position: string;
  Tenure: string | null;
  Compensation: string | null;
  Ownership: string | null;
};

export interface Member {
  name: string;
  position: string;
  tenure: string;
  compensation: string;
  ownership: string;
}

export interface CompanyMeta {
  name: string;
  country: string;
  currency: string;
}

export interface CompanyData {
  meta: CompanyMeta;
  leadership_team: {
    members: RawMember[];      // <- use RawMember
    metrics: { average_tenure: string; average_age: string; total_members: number };
  };
  board_members: {
    members: RawMember[];      // <- use RawMember
    metrics: { average_tenure: string; average_age: string; total_members: number };
  };
}

export interface CompaniesData {
  companies: Record<string, CompanyData>;
}

export interface Company {
  id: string;
  name: string;
  icon: string;
  description: string;
  location: string;
  color?: string;     // optional
}