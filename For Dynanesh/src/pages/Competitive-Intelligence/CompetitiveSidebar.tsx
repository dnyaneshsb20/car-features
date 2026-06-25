import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  Network, Map, BarChart3, TrendingUp,
  LayoutDashboard, Megaphone, IndianRupee, Shield, BadgeDollarSign, Lock,
} from "lucide-react";
import type { RootState } from "../../store/store";
import { canAccessCITab } from "../../config/permissions";
import type { CITab } from "../../config/permissions";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../components/tooltip";

interface MenuItem {
  id: CITab;
  label: string;
  icon: React.ElementType;
  path: string;
  comingSoon?: boolean; // visually disabled (feature not built yet)
}

const menuItems: MenuItem[] = [
  { id: "marketing-intelligence",       label: "Marketing Intelligence",   icon: Network,         path: "/spiroai-pv/competitiveintelligence/marketing-intelligence" },
  { id: "customer-intelligence",       label: "Customer Intelligence",    icon: Network,         path: "/spiroai-pv/competitiveintelligence/customer-intelligence" },
  { id: "brand-intelligence",    label: "Brand Intelligence",   icon: Megaphone,       path: "/spiroai-pv/competitiveintelligence/brand-intelligence"},
  { id: "command-center",        label: "Command Centre",       icon: LayoutDashboard, path: "/spiroai-pv/competitiveintelligence/command-center" },
  { id: "price-intelligence",    label: "Price Intelligence",   icon: BadgeDollarSign, path: "/spiroai-pv/competitiveintelligence/price-intelligence" },
  { id: "swot",                  label: "SWOT & TOWS",          icon: BarChart3,       path: "/spiroai-pv/competitiveintelligence/swot" },
  { id: "scenario-simulator",    label: "Scenario Simulator",   icon: TrendingUp,      path: "/spiroai-pv/competitiveintelligence/scenario-simulator" },
  { id: "governance",            label: "Governance",           icon: Shield,          path: "/spiroai-pv/competitiveintelligence/governance" },
  { id: "finance",               label: "Finance",              icon: IndianRupee,     path: "/spiroai-pv/competitiveintelligence/finance", comingSoon: true },
  { id: "market-map",            label: "Market Map",           icon: Map,             path: "/spiroai-pv/competitiveintelligence/market-map", comingSoon: true },
];

const CompetitiveSidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const selectedRole = useSelector((state: RootState) => state.user.selectedRole);

  const handleNavigation = (item: MenuItem, isAccessible: boolean) => {
    if (!isAccessible || item.comingSoon) return;
    const searchParams = new URLSearchParams(location.search);
    navigate(`${item.path}?${searchParams.toString()}`);
  };

  return (
    <aside className="w-64 bg-background border-r h-full overflow-y-auto">
      <nav className="p-4 space-y-2 pb-4">
        <TooltipProvider>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            // comingSoon = feature not built yet (always disabled regardless of role)
            const isComingSoon = item.comingSoon === true;

            // Role-based restriction: has role been selected AND role denies access?
            const isRoleRestricted =
              !!selectedRole && !canAccessCITab(selectedRole, item.id);

            // Final disabled state
            const isDisabled = isComingSoon || isRoleRestricted;
            const isAccessible = !isDisabled;

            const button = (
              <button
                key={item.id}
                onClick={() => handleNavigation(item, isAccessible)}
                disabled={isDisabled}
                tabIndex={isDisabled ? -1 : 0}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all
                  ${
                    isComingSoon
                      ? "bg-muted/60 text-gray-400 cursor-not-allowed"
                      : isRoleRestricted
                      ? "bg-red-50 text-red-400 cursor-not-allowed border border-red-200"
                      : isActive
                      ? "bg-gradient-to-r from-blue-600 to-green-500 text-white shadow-md"
                      : "text-foreground/70 hover:bg-muted hover:text-foreground"
                  }`}
              >
                <Icon className="h-5 w-5 flex-shrink-0" />
                <span className="text-sm font-medium flex-1 text-left">{item.label}</span>
                {/* Lock icon for role-restricted tabs */}
                {isRoleRestricted && <Lock className="h-3.5 w-3.5 flex-shrink-0 text-red-400" />}
              </button>
            );

            // Wrap role-restricted items in a tooltip
            if (isRoleRestricted) {
              return (
                <Tooltip key={item.id}>
                  <TooltipTrigger asChild>
                    <span className="block">{button}</span>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="text-xs max-w-[200px]">
                    You don't have access to {item.label}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return button;
          })}
        </TooltipProvider>
      </nav>
    </aside>
  );
};

export default CompetitiveSidebar;