import React from 'react';
import {
  PlusCircle,
  MinusCircle,
  Lightbulb,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Rocket,
  Flame
} from 'lucide-react';
import type { SwotSectionProps } from '../../../types/swot_tows';


const SWOT_ICONS = {
  strengths: {
    icon: PlusCircle,
    bgIcon: CheckCircle2,
  },
  weaknesses: {
    icon: MinusCircle,
    bgIcon: AlertTriangle,
  },
  opportunities: {
    icon: Lightbulb,
    bgIcon: Rocket,
  },
  threats: {
    icon: ShieldAlert,
    bgIcon: Flame,
  },
};

const config = {
  strengths: {
    title: 'Strengths',
    colorClass: 'emerald',
    borderColor: 'border-emerald-500',
    bgColor: 'bg-emerald-100/70',
    textColor: 'text-emerald-500',
  },
  weaknesses: {
    title: 'Weaknesses',
    colorClass: 'amber',
    borderColor: 'border-amber-500',
    bgColor: 'bg-amber-100',
    textColor: 'text-amber-500',
  },
  opportunities: {
    title: 'Opportunities',
    colorClass: 'blue',
    borderColor: 'border-blue-500',
    bgColor: 'bg-blue-100',
    textColor: 'text-blue-500',
  },
  threats: {
    title: 'Threats',
    colorClass: 'rose',
    borderColor: 'border-rose-500',
    bgColor: 'bg-rose-100',
    textColor: 'text-rose-500',
  },
};

const SwotSection: React.FC<SwotSectionProps> = ({ type, items }) => {
  const { title, borderColor, bgColor, textColor } = config[type];
  const { icon: Icon, bgIcon: BgIcon } = SWOT_ICONS[type];

  return (
    <div className={`p-3 rounded-xl border ${borderColor} ${bgColor} relative overflow-hidden`}>
      <div className={`absolute top-0 right-0 p-3 opacity-20 ${textColor}`}>
        <BgIcon size={64} />
      </div>
      <div className={`flex items-center gap-2 mb-4 ${textColor}`}>
        <Icon size={25} />
        <h3 className="font-extrabold uppercase tracking-widest text-md">{title}</h3>
      </div>
      <ul className="space-y-1">
        {items.map((item, index) => (
          <li key={index} className="text-sm text-gray-600 leading-relaxed pl-2 border-slate-200">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SwotSection;