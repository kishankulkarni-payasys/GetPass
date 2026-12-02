/**
 * GetPass Mobile
 * Role-aware shell: login -> role-based home screen, wired to the FastAPI backend.
 *
 * @format
 */

import React from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './src/api/queryClient';
import { AuthProvider } from './src/auth/AuthContext';
import { LanguageProvider } from './src/i18n/LanguageContext';
import RootNavigator from './src/navigation/RootNavigator';
import { AppToast } from './src/components/AppToast';

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <LanguageProvider>
            <RootNavigator />
          </LanguageProvider>
        </AuthProvider>
      </QueryClientProvider>
      {/* Mounted once at the app root so any screen can fire a toast via src/utils/toast.ts. */}
      <AppToast />
    </SafeAreaProvider>
  );
}

export default App;
