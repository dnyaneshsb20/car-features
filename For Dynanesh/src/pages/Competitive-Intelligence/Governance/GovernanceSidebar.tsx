import type { Company } from "../../../types/governance";

interface Props {
  companies: Company[];
  currentId: string;
  onSelect: (id: string) => void;
}

export default function GovernanceSidebar({ companies, currentId, onSelect }: Props) {
  return (
    <aside className="hidden md:block w-50 bg-white border-r border-gray-100">
      <div className="p-4 border-b">
        <h2 className="text-base font-semibold text-gray-800">Companies</h2>
      </div>
      <nav className="p-2 space-y-1">
        {companies.map(c => (
          <button
            key={c.id}
            onClick={() => onSelect(c.id)}
            className={`flex items-center gap-3 w-full p-2.5 rounded-lg text-left transition
              ${currentId === c.id ? 'bg-blue-50 border-l-4 border-blue-600 font-medium' : 'hover:bg-gray-50 text-gray-700'}`}
          >
            <div className="w-8 h-8 rounded-md bg-gray-50 flex items-center justify-center shrink-0">
              <img src={c.icon} alt={c.name} className="w-6 h-6 object-contain" />
            </div>
            <div className="text-sm">
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-gray-500">{c.location}</div>
            </div>
          </button>
        ))}
      </nav>
    </aside>
  );
}