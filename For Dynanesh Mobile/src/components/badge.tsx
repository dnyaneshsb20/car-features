import React from 'react';
import { View, Text, ViewProps, TextProps } from 'react-native';

export interface BadgeProps extends ViewProps {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline';
  textClassName?: string;
  children: React.ReactNode;
}

export function Badge({ 
  className, 
  variant = 'default',
  textClassName,
  children, 
  ...props 
}: BadgeProps) {
  
  const getVariantStyles = (): string => {
    switch (variant) {
      case 'secondary': return 'bg-gray-100 border-transparent';
      case 'destructive': return 'bg-red-500 border-transparent';
      case 'outline': return 'border-gray-200 text-gray-900';
      default: return 'bg-gray-900 border-transparent';
    }
  };

  const getTextStyles = (): string => {
    switch (variant) {
      case 'secondary': return 'text-gray-900';
      case 'outline': return 'text-gray-900';
      default: return 'text-white';
    }
  };

  return (
    <View 
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 ${getVariantStyles()} ${className || ''}`}
      {...props}
    >
      <Text className={`text-xs font-semibold ${getTextStyles()} ${textClassName || ''}`}>
        {children}
      </Text>
    </View>
  );
}
