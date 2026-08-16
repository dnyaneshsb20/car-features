import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { Play } from 'lucide-react-native';

export default function ScenarioInputSection({ onSimulate, disabled }: { onSimulate: (data: any) => void, disabled: boolean }) {
  const [scenarioText, setScenarioText] = useState('');

  return (
    <View className="bg-gray-50 rounded-xl p-4 border border-gray-200 mb-4">
      <Text className="font-bold text-gray-800 mb-2">Define Scenario</Text>
      <TextInput
        className="bg-white border border-gray-300 rounded-lg p-3 text-gray-700 h-32"
        placeholder="E.g., What happens if competitor X drops price by 5%?"
        multiline
        textAlignVertical="top"
        value={scenarioText}
        onChangeText={setScenarioText}
      />
      <TouchableOpacity
        onPress={() => onSimulate({ text: scenarioText })}
        disabled={disabled || !scenarioText}
        className={`mt-4 flex-row items-center justify-center py-3 rounded-lg ${disabled || !scenarioText ? 'bg-blue-300' : 'bg-blue-600'}`}
      >
        <Play color="#fff" size={16} />
        <Text className="text-white font-bold ml-2">Run Simulation</Text>
      </TouchableOpacity>
    </View>
  );
}
