import React from 'react';
import { TouchableOpacity, Text, TouchableOpacityProps, TextStyle, ViewStyle } from 'react-native';

export interface ButtonProps extends TouchableOpacityProps {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  textClassName?: string;
  children: React.ReactNode;
}

export function Button({ 
  className, 
  variant = 'default', 
  size = 'default', 
  textClassName,
  children, 
  ...props 
}: ButtonProps) {
  
  const getVariantStyles = (): string => {
    switch (variant) {
      case 'destructive': return 'bg-red-500';
      case 'outline': return 'border border-gray-200 bg-transparent';
      case 'secondary': return 'bg-gray-100';
      case 'ghost': return 'bg-transparent';
      case 'link': return 'bg-transparent';
      default: return 'bg-gray-900';
    }
  };

  const getSizeStyles = (): string => {
    switch (size) {
      case 'sm': return 'h-9 px-3 rounded-md';
      case 'lg': return 'h-11 px-8 rounded-md';
      case 'icon': return 'h-10 w-10 justify-center items-center';
      default: return 'h-10 px-4 py-2 rounded-md';
    }
  };

  const getTextStyles = (): string => {
    switch (variant) {
      case 'outline':
      case 'ghost':
        return 'text-gray-900';
      case 'link':
        return 'text-gray-900 underline';
      case 'secondary':
        return 'text-gray-900';
      default:
        return 'text-white';
    }
  };

  return (
    <TouchableOpacity 
      className={`flex flex-row items-center justify-center ${getVariantStyles()} ${getSizeStyles()} ${className || ''}`}
      {...props}
    >
      <Text className={`font-medium ${getTextStyles()} ${textClassName || ''}`}>
        {children}
      </Text>
    </TouchableOpacity>
  );
}
