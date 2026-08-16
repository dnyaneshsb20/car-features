import React from 'react';
import { View, Text, ScrollView } from 'react-native';

interface Member {
  name: string;
  position: string;
  tenure: string;
  compensation: string;
  ownership: string;
}

function MemberCard({ member }: { member: Member }) {
  const initials = member.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4 min-w-[300px]">
      <View className="flex-row items-center gap-3">
        <View className="w-12 h-12 rounded-full bg-emerald-500 items-center justify-center">
          <Text className="text-white font-bold text-lg">{initials}</Text>
        </View>
        <View className="flex-1">
          <Text className="font-bold text-base text-gray-900" numberOfLines={1}>{member.name}</Text>
          <Text className="text-sm text-gray-600 mt-0.5" numberOfLines={2}>{member.position}</Text>
        </View>
      </View>

      <View className="mt-4 flex-row justify-between border-t border-gray-100 pt-3">
        <View className="flex-1 items-center border-r border-gray-200">
          <Text className="text-[10px] font-bold text-gray-400 uppercase">Tenure</Text>
          <Text className={`text-sm font-semibold mt-1 ${member.tenure && member.tenure !== '-' ? 'text-emerald-600' : 'text-gray-400'}`}>
            {member.tenure || '-'}
          </Text>
        </View>
        <View className="flex-1 items-center border-r border-gray-200">
          <Text className="text-[10px] font-bold text-gray-400 uppercase">Comp</Text>
          <Text className={`text-sm font-semibold mt-1 ${member.compensation && member.compensation !== '-' ? 'text-rose-600' : 'text-gray-400'}`}>
            {member.compensation || '-'}
          </Text>
        </View>
        <View className="flex-1 items-center">
          <Text className="text-[10px] font-bold text-gray-400 uppercase">Own</Text>
          <Text className={`text-sm font-semibold mt-1 text-center px-1 ${member.ownership && member.ownership !== '-' ? 'text-blue-600' : 'text-gray-400'}`} numberOfLines={2}>
            {member.ownership || '-'}
          </Text>
        </View>
      </View>
    </View>
  );
}

interface Props {
  members: Member[];
}

export default function MembersGrid({ members }: Props) {
  if (members.length === 0) {
    return (
      <View className="py-10 items-center">
        <Text className="text-gray-500">No data available</Text>
      </View>
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
      {members.map((member, i) => (
        <MemberCard key={i} member={member} />
      ))}
    </ScrollView>
  );
}
