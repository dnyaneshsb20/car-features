import type { UserRole } from "../store/userSlice";

// ─── Main Section Keys ────────────────────────────────────────────────────────
export type MainSection =
  | "competitiveintelligence"
  | "riskintelligence"
  | "strategicintelligence"
  | "supplychainintelligence"
  | "auditintelligence"

// ─── Competitive Intelligence Tab Keys ───────────────────────────────────────
export type CITab =
  | "command-center"
  | "marketing-intelligence"
  | "customer-intelligence"
  | "price-intelligence"
  | "market-map"
  | "swot"
  | "scenario-simulator"
  | "brand-intelligence"
  | "finance"
  | "governance";

// ─── Permission Map ───────────────────────────────────────────────────────────
// Defines what each role can access.
// Easy to extend: just add a new role key and list allowed sections/tabs.

interface RolePermissions {
  mainSections: MainSection[];
  ciTabs: CITab[];
}

const ALL_MAIN_SECTIONS: MainSection[] = [
  "competitiveintelligence",
  "riskintelligence",
  "strategicintelligence",
  "supplychainintelligence",
  "auditintelligence"
];

const ALL_CI_TABS: CITab[] = [
  "command-center",
  "marketing-intelligence",
  "customer-intelligence",
  "price-intelligence",
  "market-map",
  "swot",
  "scenario-simulator",
  "brand-intelligence",
  "finance",
  "governance",
];

export const ROLE_PERMISSIONS: Record<NonNullable<UserRole>, RolePermissions> =
  {
    // ── Sales & Marketing Manager → sees everything ───────────────────────────
    sales_marketing_manager: {
      mainSections: ALL_MAIN_SECTIONS,
      ciTabs: ALL_CI_TABS,
      // siTabs:ALL_SI_TABS,
    },

    // ── Product Line Manager → no supplychainintelligence, no marketing-intelligence ─────────────────────────────
    product_line_manager: {
      mainSections: ["competitiveintelligence", "riskintelligence"],
      ciTabs: ALL_CI_TABS.filter((tab) => tab !== "marketing-intelligence"),
    },

    // ── Purchase & Supply Chain Manager → no competitiveintelligence, no marketing-intelligence, no price-intelligence , no brand-intelligence
    purchase_supply_chain_manager: {
      mainSections: ["riskintelligence","supplychainintelligence"],
      ciTabs: ALL_CI_TABS.filter(
        (tab) => tab !== "marketing-intelligence" && tab !== "price-intelligence" && tab !== "brand-intelligence"
      ),
    },
    // ── Admin → sees everything ───────────────────────────────────────────────
    admin: {
      mainSections: ALL_MAIN_SECTIONS,
      ciTabs: ALL_CI_TABS,
      // siTabs:ALL_SI_TABS,
    }
  };

// ─── Helper Functions ─────────────────────────────────────────────────────────

export function canAccessSection(
  role: UserRole,
  section: MainSection
): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].mainSections.includes(section);
}

export function canAccessCITab(role: UserRole, tab: CITab): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].ciTabs.includes(tab);
}

// ─── Role Display Labels (for the dropdown in Header) ────────────────────────
export const ROLE_LABELS: Record<NonNullable<UserRole>, string> = {
  sales_marketing_manager: "Sales & Marketing Manager",
  product_line_manager: "Product Line Manager",
  purchase_supply_chain_manager: "Purchase & Supply Chain Manager",
  admin: "Admin"
};