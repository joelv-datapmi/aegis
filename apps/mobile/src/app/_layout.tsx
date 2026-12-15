import '../global.css';

import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular';
import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono/500Medium';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { colors } from '@ripcord/ui';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AnimatedSplash, splashAlreadyPlayed } from '@/components/ripcord/animated-splash';
import { Toast } from '@/components/ripcord/ui';
import { AppProviders } from '@/features/core/data-access/app-providers';
import { warmUpApi } from '@/features/ripcord/api';
import { RcProvider, useRc } from '@/features/ripcord/store';

// Wake the hosted backend (it may sleep when idle) while the splash and onboarding play.
warmUpApi();

// Hold the splash until the OpenDesign typefaces are registered, so no screen paints in the fallback font.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function Layout() {
  const [fontsLoaded, fontError] = useFonts({
    Geist_500Medium, Geist_600SemiBold, GeistMono_400Regular, GeistMono_500Medium, Inter_400Regular, Inter_500Medium, Inter_600SemiBold,
  });
  const ready = fontsLoaded || !!fontError; // On font failure, continue with the system fallback rather than blocking the app.
  // The animated hand-off plays once per JS runtime; it hides the native splash itself once its first frame is laid out.
  const [splashDone, setSplashDone] = useState(splashAlreadyPlayed);
  useEffect(() => { if (ready && splashDone) void SplashScreen.hideAsync().catch(() => undefined); }, [ready, splashDone]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaProvider>
      <AppProviders>
        <RcProvider>
          <RootNav />
        </RcProvider>
      </AppProviders>
      {splashDone ? null : <AnimatedSplash onDone={() => setSplashDone(true)} />}
    </SafeAreaProvider>
  );
}

function RootNav() {
  const { onboarded, toast } = useRc();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {!onboarded ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
        </Stack>
      ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="token/[symbol]" />
          <Stack.Screen name="exit-reality/[symbol]" />
          <Stack.Screen name="emergency-exit/[symbol]" options={{ animation: 'slide_from_bottom', presentation: 'modal' }} />
          <Stack.Screen name="liquidity/[symbol]" />
          <Stack.Screen name="whale" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="tools" />
        </Stack>
      )}
      <Toast message={toast} />
    </View>
  );
}
