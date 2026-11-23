import React from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Provider, useSelector } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { StatusBar } from 'expo-status-bar';
import './global.css';

import store, { persistor, type RootState } from './src/store/store';
import BrandIntelligence from './src/pages/BrandIntelligence';
import LoginScreen from './src/pages/LoginScreen';

function MainApp() {
  const user = useSelector((state: RootState) => state.user);
  // User is considered authenticated if userPrincipalName is non-empty and not access-denied
  const isAuthenticated = Boolean(user?.userPrincipalName && !user?.isAccessDenied);

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <BrandIntelligence />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SafeAreaProvider>
          <MainApp />
        </SafeAreaProvider>
      </PersistGate>
    </Provider>
  );
}
