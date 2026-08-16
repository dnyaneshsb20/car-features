import React, { useState } from 'react';
import { View, ScrollView, Text, TouchableOpacity } from 'react-native';
import { Menu, TrendingUp } from 'lucide-react-native';
import ScenarioInputSection from './ScenarioInputSection';
import ScenarioLoadingState from './ScenarioLoadingState';
import ScenarioResultSection from './ScenarioResultSection';
import ScenarioErrorMessage from './ScenarioErrorMessage';

interface ScenarioSimulatorProps {
  onToggleSidebar?: () => void;
}

export default function ScenarioSimulator({ onToggleSidebar }: ScenarioSimulatorProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<any>(null);

  const handleSimulate = (inputData: any) => {
    setLoading(true);
    setError('');
    setResults(null);
    
    // Mock simulation
    setTimeout(() => {
      setLoading(false);
      setResults({ success: true, message: "Scenario simulated successfully." });
    }, 2000);
  };

  return (
    <ScrollView className="flex-1 bg-white p-4">
      {/* HEADER SECTION */}
      <View className="flex-row items-center justify-between mb-4 pb-2 border-b-2 border-blue-600">
        <View className="flex-row items-center gap-2">
          {onToggleSidebar && (
            <TouchableOpacity onPress={onToggleSidebar} className="mr-2">
              <Menu color="#2563eb" size={24} />
            </TouchableOpacity>
          )}
          <TrendingUp color="#2563eb" size={22} />
          <Text className="text-xl text-gray-800 font-bold">Scenario Simulator</Text>
        </View>
      </View>

      <ScenarioInputSection onSimulate={handleSimulate} disabled={loading} />
      
      {loading && <ScenarioLoadingState />}
      {error ? <ScenarioErrorMessage message={error} /> : null}
      {results && !loading && <ScenarioResultSection results={results} />}
    </ScrollView>
  );
}
