import type { Member } from '../../../types/governance';

function MemberCard({ member }: { member: Member }) {
  // Get initials
  const initials = member.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="bg-white rounded-2xl p-4 shadow-md border border-gray-100 hover:-translate-y-1 hover:shadow-lg transition-all min-w-[240px]">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <div className="w-12 h-12 rounded-full bg-emerald-500 flex items-center justify-center text-white font-semibold text-lg">
            {initials}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-[15px] text-gray-900 truncate">{member.name}</h3>
          <p className="text-[13px] text-gray-700 mt-0.5 leading-tight truncate">{member.position}</p>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <div className="flex-1 bg-gray-100 rounded-lg px-3 py-2 flex flex-col items-start">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wide">Tenure</span>
          <span className={`text-[14px] font-semibold mt-1 ${member.tenure && member.tenure !== '-' ? 'text-emerald-600' : 'text-gray-400'}`}>
            {member.tenure || '-'}
          </span>
        </div>
        <div className="flex-1 bg-gray-100 rounded-lg px-3 py-2 flex flex-col items-start">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wide">Comp</span>
          <span className={`text-[14px] font-semibold mt-1 ${member.compensation && member.compensation !== '-' ? 'text-rose-600' : 'text-gray-400'}`}>
            {member.compensation || '-'}
          </span>
        </div>
        <div className="flex-1 bg-gray-100 rounded-lg px-3 py-2 flex flex-col items-start">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wide">Own</span>
          <span
            className={`text-[14px] font-semibold mt-1 whitespace-pre-line break-words text-right w-full ${
              member.ownership && member.ownership !== '-' ? 'text-blue-600' : 'text-gray-400'
            }`}
            style={{ wordBreak: 'break-word' }}
          >
            {member.ownership || '-'}
          </span>
        </div>
      </div>
    </div>
  );
}

interface Props {
  members: Member[];
}

export default function MembersGrid({ members }: Props) {
  if (members.length === 0) {
    return <div className="col-span-full text-center py-8 text-gray-500">No data available</div>;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
      {members.map((member, i) => (
        <MemberCard key={i} member={member} />
      ))}
    </div>
  );
}