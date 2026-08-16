import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { Target, ShieldAlert, Compass, Truck, FileSearch, ChevronRight } from 'lucide-react-native';
import './global.css'; // NativeWind v4 requires a global CSS file

import store, { persistor } from './src/store/store';
import { CustomHeaderTitle, TataHeaderLeft, UserHeaderRight } from './src/components/Header';
import RiskIntelligence from './src/pages/RiskIntelligence';
import CompetitiveIntelligence from './src/pages/CompetitiveIntelligence';
import StrategicIntelligence from './src/pages/StrategicIntelligence';
import SupplyChainIntelligence from './src/pages/SupplyChainIntelligence';
import AuditIntelligence from './src/pages/AuditIntelligence';

const MODULES = [
  { id: '1', title: 'Competitive Intelligence', subtitle: 'Market Analysis', icon: Target, iconColor: '#4f46e5', iconBg: '#e0e7ff', route: 'Competitive Intelligence' },
  { id: '2', title: 'Risk Intelligence', subtitle: 'Threat Detection', icon: ShieldAlert, iconColor: '#e11d48', iconBg: '#ffe4e6', route: 'Risk Intelligence' },
  { id: '3', title: 'Strategic Intelligence', subtitle: 'Long-term Planning', icon: Compass, iconColor: '#9333ea', iconBg: '#f3e8ff', route: 'Strategic Intelligence' },
  { id: '4', title: 'Supply Chain Intelligence', subtitle: 'Logistics Operations', icon: Truck, iconColor: '#d97706', iconBg: '#fef3c7', route: 'Supply Chain' },
  { id: '5', title: 'Audit Intelligence', subtitle: 'Compliance & Safety', icon: FileSearch, iconColor: '#059669', iconBg: '#d1fae5', route: 'Audit Intelligence' },
];

function HomeScreen({ navigation }: any) {
  return (
    <ScrollView className="flex-1 bg-slate-50" contentContainerStyle={{ paddingBottom: 40 }}>
      <View className="px-6 pt-4 pb-5 bg-white rounded-b-[32px] border-b border-slate-100" style={{ elevation: 2, shadowColor: '#94a3b8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12 }}>
        <Text className="text-3xl font-extrabold text-slate-900 tracking-tight">Dashboard</Text>
        <Text className="text-slate-500 mt-1 text-sm leading-relaxed">
          Welcome to SPIRO AI. Select an intelligence module below to view real-time insights and analytics.
        </Text>
      </View>
      
      <View className="flex-row flex-wrap justify-between px-5 mt-4">
        {MODULES.map((mod) => (
          <TouchableOpacity 
            key={mod.id}
            activeOpacity={0.7}
            className="w-[48%] bg-white p-4 rounded-3xl mb-4 border border-slate-100 items-start"
            style={{
              shadowColor: '#64748b',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.08,
              shadowRadius: 16,
              elevation: 3,
            }}
            onPress={() => navigation.navigate(mod.route)}
          >
            <View style={{ backgroundColor: mod.iconBg }} className="w-12 h-12 rounded-2xl items-center justify-center mb-4">
              <mod.icon size={22} color={mod.iconColor} />
            </View>
            <Text className="text-slate-800 font-bold text-[15px] mb-1 leading-tight">{mod.title}</Text>
            <Text className="text-slate-400 text-[11px] mb-4">{mod.subtitle}</Text>
            <View className="flex-row items-center mt-auto bg-slate-50 px-3 py-1.5 rounded-full">
              <Text className="text-blue-600 text-[10px] font-bold uppercase tracking-wider mr-1">View</Text>
              <ChevronRight size={12} color="#2563eb" />
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SafeAreaProvider>
          <NavigationContainer>
            <Stack.Navigator
              screenOptions={{
                headerStyle: { backgroundColor: '#fff' },
                headerTintColor: '#111827',
                headerTitleStyle: { fontWeight: 'bold' },
                headerTitleAlign: 'center',
              }}
            >
              <Stack.Screen 
                name="Home" 
                component={HomeScreen} 
                options={{ 
                  headerTitle: (props) => <CustomHeaderTitle />,
                  headerLeft: (props) => <TataHeaderLeft />,
                  headerRight: (props) => <UserHeaderRight />
                }} 
              />
              <Stack.Screen 
                name="Competitive Intelligence" 
                component={CompetitiveIntelligence} 
              />
              <Stack.Screen 
                name="Risk Intelligence" 
                component={RiskIntelligence} 
              />
              <Stack.Screen 
                name="Strategic Intelligence" 
                component={StrategicIntelligence} 
              />
              <Stack.Screen 
                name="Supply Chain" 
                component={SupplyChainIntelligence} 
              />
              <Stack.Screen 
                name="Audit Intelligence" 
                component={AuditIntelligence} 
              />
            </Stack.Navigator>
          </NavigationContainer>
        </SafeAreaProvider>
      </PersistGate>
    </Provider>
  );
}
