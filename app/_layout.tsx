import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PaperProvider } from 'react-native-paper';
import { ThemeProvider } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  SourceSerifPro_400Regular,
  SourceSerifPro_600SemiBold,
  SourceSerifPro_700Bold,
  SourceSerifPro_400Regular_Italic,
} from '@expo-google-fonts/source-serif-pro';
import { colors, paperTheme, navigationTheme } from '../src/constants/theme';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { AppLoadingScreen } from '../src/components/AppLoadingScreen';
import { getAuthRedirect } from '../src/utils/authRouting';
import { applyWebThemeChrome, resolveWebThemeChromeColor } from '../src/utils/webThemeChrome';
import { useIosPwaHeaderOptions } from '../src/hooks/useIosPwaHeaderOptions';
import { recoverPendingSaves } from '../src/services/pendingSaveRecovery';
import { announceNotesChanged } from '../src/state/noteTrash';
import DeletedNoteSnackbar from '../src/components/DeletedNoteSnackbar';
import DeletedTemplateSnackbar from '../src/components/DeletedTemplateSnackbar';
import WebAlertDialogHost from '../src/components/WebAlertDialogHost';

// Keep splash screen visible while fonts and initial resources load
SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore failure in web or reloaded environments
});

function RootNavigationLayout() {
  const { user, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();
  const hasCompletedProfile = Boolean(profile && profile.username);
  const isLoggedIntoApp = Boolean(user && hasCompletedProfile);
  const iosPwaHeaderOptions = useIosPwaHeaderOptions();

  useEffect(() => {
    // Wait until navigation container is fully mounted and auth check is done
    if (!navigationState?.key || loading) {
      return;
    }

    const redirectRoute = getAuthRedirect(Boolean(user), segments, loading, hasCompletedProfile);
    if (redirectRoute) {
      router.replace(redirectRoute as any);
    }
  }, [user, profile, loading, segments, navigationState?.key, hasCompletedProfile]);

  useEffect(() => {
    // Login/auth keeps page base; logged-in app matches header/tab bar surface.
    if (loading) {
      applyWebThemeChrome(resolveWebThemeChromeColor(false));
      return;
    }
    applyWebThemeChrome(resolveWebThemeChromeColor(isLoggedIntoApp));
  }, [loading, isLoggedIntoApp]);

  useEffect(() => {
    if (!user?.uid) return;
    recoverPendingSaves(user.uid).then((recovered) => {
      if (recovered) announceNotesChanged();
    });
  }, [user?.uid]);

  if (loading) {
    return <AppLoadingScreen stage={user ? 'loadingProfile' : 'signingIn'} />;
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          ...iosPwaHeaderOptions,
          headerStyle: {
            backgroundColor: colors.bgSurface,
          },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 17,
            color: colors.textPrimary,
          },
          headerShadowVisible: false,
          contentStyle: {
            backgroundColor: colors.bgBase,
          },
          animation: 'slide_from_right',
        }}
      >
        {/* Main App Tabs */}
        <Stack.Screen
          name="(tabs)"
          options={{
            headerShown: false,
          }}
        />

        {/* Auth Flow Group */}
        <Stack.Screen
          name="(auth)"
          options={{
            headerShown: false,
            animation: 'fade',
          }}
        />

        {/* Note Detail */}
        <Stack.Screen
          name="note/[id]"
          options={{
            title: 'Note',
            headerShown: true,
            headerBackTitle: 'Back',
          }}
        />

        {/* Note Editor */}
        <Stack.Screen
          name="note/edit"
          options={{
            title: 'Edit Note',
            headerShown: true,
            headerBackTitle: 'Back',
          }}
        />

        {/* Friend note compare */}
        <Stack.Screen
          name="note/compare"
          options={{
            title: 'Compare notes',
            headerShown: true,
            headerBackTitle: 'Back',
          }}
        />

        {/* Friend Profile */}
        <Stack.Screen
          name="friend/[id]"
          options={{
            title: 'Friend Profile',
            headerShown: true,
            headerBackTitle: 'Back',
          }}
        />

        <Stack.Screen
          name="recently-deleted"
          options={{
            title: 'Recently Deleted',
            headerShown: true,
            headerBackTitle: 'Back',
          }}
        />

        <Stack.Screen
          name="templates/index"
          options={{
            title: 'My templates',
            headerShown: true,
            headerBackTitle: 'Back',
          }}
        />

        <Stack.Screen
          name="templates/[id]"
          options={{
            title: 'Template',
            headerShown: true,
            headerBackTitle: 'Back',
          }}
        />

        <Stack.Screen
          name="bible-versions"
          options={{
            title: 'Bible Versions',
            headerShown: true,
            headerBackTitle: 'Back',
          }}
        />

        {/* Notification Center Modal */}
        <Stack.Screen
          name="notifications"
          options={{
            title: 'Notifications',
            presentation: 'modal',
            headerShown: true,
            animation: 'slide_from_bottom',
          }}
        />
      </Stack>
      {user ? <DeletedNoteSnackbar /> : null}
      {user ? <DeletedTemplateSnackbar /> : null}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SourceSerifPro: SourceSerifPro_400Regular,
    'SourceSerifPro-Regular': SourceSerifPro_400Regular,
    'SourceSerifPro-SemiBold': SourceSerifPro_600SemiBold,
    'SourceSerifPro-Bold': SourceSerifPro_700Bold,
    'SourceSerifPro-Italic': SourceSerifPro_400Regular_Italic,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return <AppLoadingScreen stage="starting" />;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <PaperProvider theme={paperTheme}>
          <AuthProvider>
            <RootNavigationLayout />
          </AuthProvider>
          <WebAlertDialogHost />
        </PaperProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
