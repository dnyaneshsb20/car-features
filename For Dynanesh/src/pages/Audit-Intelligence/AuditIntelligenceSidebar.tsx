import React from 'react';
import { RefreshCw, BookOpen, AlertTriangle, CheckCircle, Clock, Search } from 'lucide-react';

interface DepartmentInfo {
  name: string;
  scope: string;
  has_analysis: boolean;
  latest_version: number;
  status: string;
}

interface SidebarProps {
  departments: DepartmentInfo[];
  selectedDepartment: string | null;
  onSelectDepartment: (name: string) => void;
  onRefresh: () => void;
  loading: boolean;
}

export default function AuditIntelligenceSidebar({
  departments,
  selectedDepartment,
  onSelectDepartment,
  onRefresh,
  loading
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = React.useState('');

  const filteredDepartments = departments.filter((dept) =>
    dept.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    dept.scope.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <aside className="w-56 bg-slate-50 border-r border-slate-200/80 flex flex-col flex-shrink-0 h-full overflow-hidden select-none">
      {/* Sidebar Header / Controls */}
      <div className="p-4 border-b border-slate-200/60 bg-white flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
            Audit Plans
          </span>
          <button
            onClick={onRefresh}
            disabled={loading}
            className={`p-1.5 rounded-lg border border-slate-200 text-slate-500 bg-white hover:bg-slate-50 hover:text-slate-700 transition-all active:scale-95 disabled:opacity-50 cursor-pointer ${
              loading ? 'animate-spin' : ''
            }`}
            title="Refresh Plans"
          >
            <RefreshCw className="text-xs" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
          <input
            type="text"
            placeholder="Filter departments..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-500 focus:bg-white transition-all font-medium placeholder-slate-400"
          />
        </div>
      </div>

      {/* Departments List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filteredDepartments.length === 0 ? (
          <div className="text-center py-10 px-4">
            <BookOpen className="text-slate-300 text-3xl mx-auto mb-2" />
            <p className="text-xs text-slate-400 font-medium">
              No plans found matching your search.
            </p>
          </div>
        ) : (
          filteredDepartments.map((dept) => {
            const active = selectedDepartment === dept.name;
            const hasAnalysis = dept.has_analysis;

            // Determine status badge colors
            let statusColorClass = '';
            let statusText = '';
            let StatusIcon = Clock;

            if (dept.status === 'analyzing') {
              statusColorClass = 'bg-amber-50 text-amber-700 border-amber-200';
              statusText = 'Analyzing';
              StatusIcon = Clock;
            } else if (!hasAnalysis) {
              statusColorClass = 'bg-rose-50 text-rose-700 border-rose-100';
              statusText = 'Needs AI Run';
              StatusIcon = AlertTriangle;
            } else {
              statusColorClass = 'bg-emerald-50 text-emerald-700 border-emerald-100';
              statusText = `v${dept.latest_version}`;
              StatusIcon = CheckCircle;
            }

            return (
              <button
                key={dept.name}
                onClick={() => onSelectDepartment(dept.name)}
                className={`w-full text-left p-3.5 rounded-xl border transition-all duration-200 flex flex-col gap-2 group cursor-pointer ${
                  active
                    ? 'bg-blue-600 border-blue-600 shadow-md shadow-blue-100 text-white translate-x-1'
                    : 'bg-white hover:bg-slate-100/50 border-slate-200/80 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="flex items-start gap-2.5 justify-between w-full">
                  {/* Remove line-clamp, allow wrapping, add title for full text */}
                  <div
                    className="font-semibold text-xs tracking-tight leading-snug"
                    title={dept.name}
                  >
                    {dept.name}
                  </div>

                  {/* Status Indicator */}
                  <span
                    className={`text-[9px] font-mono font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1 select-none shrink-0 ${
                      active
                        ? 'bg-blue-500/30 border-blue-400 text-white'
                        : statusColorClass
                    }`}
                  >
                    <StatusIcon className="text-[10px]" />
                    {statusText}
                  </span>
                </div>

                {/* Scope Preview — line-clamp-2 with title tooltip on hover */}
                {dept.scope && (
                  <p
                    className={`text-[10px] leading-relaxed line-clamp-2 ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                    title={dept.scope}
                  >
                    {dept.scope}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}