import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Text as SvgText, Path } from 'react-native-svg';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { UserProfileModal } from './UserProfileModal';

export const TataHeaderLeft = () => {
  return (
    <View className="flex flex-col items-center justify-center mr-2">
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="#2563eb">
        <Path d="M9.774 11.568c.193-1.322.168-2.013-1.768-1.906-2.223.124-4.476.265-7.849 1.027A5.63 5.63 0 0 0 0 12c0 1.52.618 2.99 1.787 4.254 1.06 1.144 2.556 2.095 4.326 2.752a15.48 15.48 0 0 0 2.014.588c.13-.527.959-3.907 1.616-7.823l.03-.202m14.07-.88c-3.372-.762-5.624-.902-7.846-1.026-1.937-.107-1.962.584-1.768 1.906l.046.298c.65 3.848 1.458 7.16 1.598 7.72C20.595 18.508 24 15.516 24 12c0-.443-.054-.88-.157-1.311m-.491-1.324a7.163 7.163 0 0 0-1.14-1.618c-1.06-1.144-2.555-2.095-4.325-2.752-1.784-.662-3.82-1.011-5.887-1.011-2.068 0-4.103.35-5.887 1.01-1.77.658-3.266 1.61-4.326 2.753A7.17 7.17 0 0 0 .648 9.366c2.304-.557 6.245-1.293 9.904-1.37.353-.008.596.105.756.307.196.248.18 1.128.175 1.522l-.104 10.18a18.507 18.507 0 0 0 1.244 0l-.104-10.18c-.005-.394-.02-1.274.175-1.522.16-.202.403-.315.756-.308 3.658.078 7.597.813 9.902 1.37z" />
      </Svg>
      <Text className="text-[7px] font-bold mt-0.5 text-blue-600 tracking-wider">TATA MOTORS</Text>
    </View>
  );
};

export const CustomHeaderTitle = () => {
  return (
    <View className="flex flex-col items-center justify-center">
      <View style={{ width: 120, height: 28, alignItems: 'center', justifyContent: 'center' }}>
        <Svg height="100%" width="100%" viewBox="0 0 120 28">
          <Defs>
            <LinearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor="#2563eb" stopOpacity="1" />
              <Stop offset="50%" stopColor="#3b82f6" stopOpacity="1" />
              <Stop offset="100%" stopColor="#22c55e" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <SvgText
            fill="url(#grad)"
            fontSize="22"
            fontWeight="bold"
            x="60"
            y="22"
            textAnchor="middle"
            letterSpacing="2"
          >
            SPIRO AI
          </SvgText>
        </Svg>
      </View>
      <View className="flex-row items-center justify-center mt-1">
        <View className="h-[1px] w-3 bg-blue-300 mr-1.5" />
        <Text className="text-[9px] font-bold tracking-widest uppercase flex-row items-center">
          <Text className="text-blue-600">See Risk</Text>
          <Text className="text-gray-400"> • </Text>
          <Text className="text-green-600">Seize Opportunity</Text>
        </Text>
        <View className="h-[1px] w-3 bg-green-300 ml-1.5" />
      </View>
    </View>
  );
};

export const UserHeaderRight = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [imgError, setImgError] = useState(false);
  const user = useSelector((state: RootState) => state.user);

  function getInitials(givenName = "", surname = "") {
    const firstInitial = givenName[0]?.toUpperCase() || "";
    const lastInitial = surname[0]?.toUpperCase() || "";
    return `${firstInitial}${lastInitial}` || "U";
  }

  function getColorFromName(name: string) {
    const colors = ["bg-red-500", "bg-blue-500", "bg-green-500", "bg-yellow-500", "bg-purple-600"];
    const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[hash % colors.length];
  }

  const firstName = user?.givenName || "";
  const lastName = user?.surname || "";
  const photoUrl = user?.photoUrl || "";
  const initials = getInitials(firstName, lastName);
  const avatarColorClass = getColorFromName(`${firstName} ${lastName}`);

  const colorMap: Record<string, string> = {
    "bg-red-500": "#ef4444",
    "bg-blue-500": "#3b82f6",
    "bg-green-500": "#22c55e",
    "bg-yellow-500": "#eab308",
    "bg-purple-600": "#9333ea"
  };
  const bgColor = colorMap[avatarColorClass] || "#3b82f6";

  return (
    <>
      <TouchableOpacity
        onPress={() => setModalVisible(true)}
        activeOpacity={0.7}
        className="mr-2 h-9 w-9 rounded-full overflow-hidden border border-gray-200"
      >
        {photoUrl && !imgError ? (
          <Image
            source={{ uri: photoUrl }}
            className="h-full w-full"
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <View style={{ backgroundColor: bgColor }} className="flex-1 items-center justify-center">
            <Text className="text-white font-bold text-xs">{initials}</Text>
          </View>
        )}
      </TouchableOpacity>

      <UserProfileModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </>
  );
};
