import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';

export const TooltipProvider = ({ children }: any) => <>{children}</>;
export const Tooltip = ({ children }: any) => <View className="relative">{children}</View>;
export const TooltipTrigger = ({ children, asChild }: any) => (
  asChild ? children : <View>{children}</View>
);
export const TooltipContent = ({ children, side }: any) => (
  <View className="hidden">
    {/* In a real app this would use a Modal or react-native-popover-view */}
    <Text>{children}</Text>
  </View>
);
