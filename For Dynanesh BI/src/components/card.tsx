import React from 'react';
import { View, Text, ViewProps, TextProps } from 'react-native';

export function Card({ className, ...props }: ViewProps) {
  return <View className={`rounded-xl border border-gray-200 bg-white shadow-sm ${className || ''}`} {...props} />;
}

export function CardHeader({ className, ...props }: ViewProps) {
  return <View className={`flex flex-col space-y-1.5 p-6 ${className || ''}`} {...props} />;
}

export function CardTitle({ className, ...props }: TextProps) {
  return <Text className={`text-2xl font-semibold leading-none tracking-tight text-gray-900 ${className || ''}`} {...props} />;
}

export function CardDescription({ className, ...props }: TextProps) {
  return <Text className={`text-sm text-gray-500 ${className || ''}`} {...props} />;
}

export function CardContent({ className, ...props }: ViewProps) {
  return <View className={`p-6 pt-0 ${className || ''}`} {...props} />;
}

export function CardFooter({ className, ...props }: ViewProps) {
  return <View className={`flex flex-row items-center p-6 pt-0 ${className || ''}`} {...props} />;
}
