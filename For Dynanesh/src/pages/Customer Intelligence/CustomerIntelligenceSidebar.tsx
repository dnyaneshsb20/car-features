import React, { useState } from "react";
import {
  BarChart3,
  Database,
  Layers,
  LineChart,
  PieChart,
  ShieldAlert,
  PanelLeft,
  ChevronDown,
  ChevronRight
} from "lucide-react";

interface SidebarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
  postsCount: string;
  selectedModel?: string;
}

interface NavItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  children?: NavItem[];
}

export default function CustomerIntelligenceSidebar({ currentView, setCurrentView, postsCount, selectedModel = "Altroz" }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({
    background: true,
    category: true,
    "brand-health": true,
    "brand-analysis": true
  });

  const toggleMenu = (key: string) => {
    setExpandedMenus(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const menuItems: NavItem[] = [
    {
      id: "background",
      label: "Background",
      icon: <Database className="h-5 w-5 flex-shrink-0" />,
      children: [
        { id: "business-objective", label: "Business Objective" },
        { id: "study-setup", label: "Study Setup" }
      ]
    },
    {
      id: "framework",
      label: "Framework",
      icon: <Layers className="h-5 w-5 flex-shrink-0" />
    },
    {
      id: "category",
      label: "Category Analysis",
      icon: <PieChart className="h-5 w-5 flex-shrink-0" />,
      children: [
        { id: "category-drivers", label: "Category Brand Drivers" },
        { id: "category-progression", label: "Category Drivers Progression" }
      ]
    },
    {
      id: "brand-health",
      label: "Brand Health",
      icon: <LineChart className="h-5 w-5 flex-shrink-0" />,
      children: [
        { id: "health-overview", label: "Brand Health Overview" },
        { id: "imagery-map", label: "Brand Imagery Map" }
      ]
    },
    {
      id: "brand-analysis",
      label: `Brand Analysis (${selectedModel})`,
      icon: <BarChart3 className="h-5 w-5 flex-shrink-0" />,
      children: [
        { id: "altroz-drivers", label: `${selectedModel} Drivers Analysis` },
        { id: "altroz-attribute-map", label: `${selectedModel} Brand Attribute Map` },
        { id: "altroz-aura", label: `${selectedModel} Brand Aura` },
        { id: "triangulation", label: "Triangulation & Intent" }
      ]
    },
    {
      id: "recommendations",
      label: "Planning Recommendations",
      icon: <ShieldAlert className="h-5 w-5 flex-shrink-0 text-emerald-600" />
    }
  ];

  const handleItemClick = (id: string) => {
    setCurrentView(id);
  };

  const renderItem = (item: NavItem, isChild = false) => {
    const hasChildren = item.children && (item.children.length > 0);
    const isExpanded = expandedMenus[item.id];
    const isSelected = currentView === item.id || (hasChildren && item.children?.some(c => c.id === currentView));

    const buttonClass = `w-full flex items-center justify-between py-2 rounded-lg transition-all outline-none focus:outline-none ${isChild 
      ? "pl-11 pr-4 text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-50"
      : isCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-4 py-2.5"} ${
      isSelected && !isChild
        ? "bg-gradient-to-r from-blue-600 to-green-500 text-white shadow-md"
        : isChild && currentView === item.id 
        ? "bg-slate-100 font-bold text-slate-900 border-l-2 border-blue-600"
        : !isSelected && !isChild ? "text-slate-600 hover:bg-slate-100 hover:text-slate-900" : ""
    }`;

    const buttonContent = (
      <div className={`flex items-center gap-3 ${isCollapsed && !isChild ? 'justify-center w-full' : ''}`}>
        {!isChild && item.icon}
        {(!isCollapsed || isChild) && <span className="text-sm flex-1 text-left whitespace-normal break-words leading-tight">{item.label}</span>}
      </div>
    );

    return (
      <div key={item.id} className="w-full">
        <button
          onClick={() => {
            if (hasChildren) {
              if (isCollapsed) {
                // If collapsed, clicking a parent should expand the sidebar
                setIsCollapsed(false);
                if (!expandedMenus[item.id]) {
                  toggleMenu(item.id);
                }
              } else {
                toggleMenu(item.id);
              }
            } else {
              handleItemClick(item.id);
            }
          }}
          title={isCollapsed && !isChild ? item.label : undefined}
          className={buttonClass}
        >
          {buttonContent}
          {hasChildren && !isCollapsed && (
            <div>
              {isExpanded ? (
                <ChevronDown className={`w-4 h-4 ${isSelected ? 'text-white/80' : 'text-slate-400'}`} />
              ) : (
                <ChevronRight className={`w-4 h-4 ${isSelected ? 'text-white/80' : 'text-slate-400'}`} />
              )}
            </div>
          )}
        </button>

        {hasChildren && isExpanded && !isCollapsed && (
          <div className="mt-1 flex flex-col gap-0.5 border-l border-slate-100 ml-6 relative">
            {item.children?.map(child => renderItem(child, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className={`${isCollapsed ? 'w-[80px]' : 'w-64'} bg-white h-full overflow-y-auto border-r border-gray-200 transition-all duration-300 flex flex-col`}>
      {/* Sidebar Header with Collapse Button */}
      <div className={`px-4 h-14 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} border-b border-gray-200 shrink-0`}>
        {!isCollapsed && <span className="font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-green-500 text-sm tracking-wide">CUSTOMER INTEL</span>}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <PanelLeft size={20} />
        </button>
      </div>

      <nav className="p-4 space-y-2 pb-4 flex-1">
        {!isCollapsed && (
          <div className="px-3 mb-2 text-[10px] font-bold text-slate-400 tracking-widest uppercase font-display">
            Core Taxonomy Menu
          </div>
        )}
        {menuItems.map(item => renderItem(item))}
      </nav>

      {/* Sidebar Footer */}
      {!isCollapsed && (
        <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Active Dataset</span>
            <span className="px-2 py-0.5 rounded bg-slate-200 font-mono text-slate-800 font-bold text-[10px]">
              {postsCount} Posts
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[9px] text-slate-400">
            <span>Source: Real Payloads</span>
            <span className="font-mono">v4.2</span>
          </div>
        </div>
      )}
    </aside>
  );
}