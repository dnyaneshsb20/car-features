import React from 'react';
import { Modal, View, Text, TouchableOpacity } from 'react-native';

export default function ChatbotModal({ isOpen, onClose, context }: any) {
  if (!isOpen) return null;

  return (
    <Modal visible={isOpen} transparent animationType="fade">
      <View className="flex-1 bg-black/50 justify-center p-4">
        <View className="bg-white rounded-xl p-4 min-h-[300px]">
           <Text className="font-bold text-gray-800 text-lg mb-4">AI Chat Assistant</Text>
           <Text className="text-gray-600 flex-1">Chat feature is being ported...</Text>
           
           <TouchableOpacity onPress={onClose} className="bg-blue-600 p-3 rounded-lg items-center">
             <Text className="text-white font-bold">Close</Text>
           </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
