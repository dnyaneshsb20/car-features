import React, {useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  Network, Map, BarChart3, TrendingUp,
  LayoutDashboard, Megaphone, IndianRupee, Shield, BadgeDollarSign, Lock,
  PanelLeft, Users,
  Activity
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
  { id: "auto-intelligence",       label: "Auto Intelligence",    icon: Activity,         path: "/spiroai-pv/competitiveintelligence/auto-intelligence" },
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
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleNavigation = (item: MenuItem, isAccessible: boolean) => {
    if (!isAccessible || item.comingSoon) return;
    const searchParams = new URLSearchParams(location.search);
    navigate(`${item.path}?${searchParams.toString()}`);
  };

  return (
    <aside className={`${isCollapsed ? 'w-[80px]' : 'w-64'} bg-background h-full overflow-y-auto bg-white transition-all duration-300 flex flex-col`}>
      {/* Sidebar Header with Collapse Button */}
      <div className={`px-4 py-3 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} border-b border-gray-200 shrink-0`}>
        {!isCollapsed && <span className="font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-green-500 text-sm tracking-wide">COMPETITIVE INTEL</span>}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <PanelLeft size={20} />
        </button>
      </div>

      <nav className="p-4 space-y-2 pb-4 flex-1">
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
                title={isCollapsed ? item.label : undefined}
                tabIndex={isDisabled ? -1 : 0}
                className={`w-full flex items-center ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-4'} py-2.5 rounded-lg transition-all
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
                {!isCollapsed && <span className="text-sm font-medium flex-1 text-left whitespace-nowrap overflow-hidden">{item.label}</span>}
                {/* Lock icon for role-restricted tabs */}
                {!isCollapsed && isRoleRestricted && <Lock className="h-3.5 w-3.5 flex-shrink-0 text-red-400" />}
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