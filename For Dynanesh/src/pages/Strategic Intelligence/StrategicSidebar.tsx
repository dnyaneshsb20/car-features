import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Activity, PanelLeft } from "lucide-react";

interface MenuItem {
  id: string;
  label: string;
  icon: React.ElementType;
  path: string;
}

const menuItems: MenuItem[] = [
  { 
    id: "auto-intelligence", 
    label: "Auto Intelligence", 
    icon: Activity, 
    path: "/spiroai-pv/strategicintelligence/auto-intelligence" 
  },
];

const StrategicSidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleNavigation = (item: MenuItem) => {
    const searchParams = new URLSearchParams(location.search);
    navigate(`${item.path}?${searchParams.toString()}`);
  };

  return (
    <aside className={`${isCollapsed ? 'w-[72px]' : 'w-64'} bg-background h-full overflow-y-auto bg-white transition-all duration-300 flex flex-col`}>
      {/* Sidebar Header with Collapse Button */}
      <div className={`px-4 py-3 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} border-b border-gray-200 shrink-0`}>
        {!isCollapsed && <span className="font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-green-500 text-sm tracking-wide">STRATEGIC INTEL</span>}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <PanelLeft size={20} />
        </button>
      </div>

      <nav className="p-4 space-y-2 pb-4 flex-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path || location.pathname.startsWith(item.path + '/');

          return (
            <button
              key={item.id}
              onClick={() => handleNavigation(item)}
              title={isCollapsed ? item.label : undefined}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-4'} py-2.5 rounded-lg transition-all
                ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600 to-green-500 text-white shadow-md"
                    : "text-foreground/70 hover:bg-muted hover:text-foreground"
                }`}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              {!isCollapsed && <span className="text-sm font-medium flex-1 text-left whitespace-nowrap overflow-hidden">{item.label}</span>}
            </button>
          );
        })}
      </nav>
    </aside>
  );
};

export default StrategicSidebar;
