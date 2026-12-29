import React, { useEffect } from "react";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Provider as PaperProvider,
  MD3LightTheme,
  MD3DarkTheme,
  Portal,
  adaptNavigationTheme,
  configureFonts,
} from "react-native-paper";
import {
  DarkTheme as NavigationDarkTheme,
  DefaultTheme as NavigationDefaultTheme,
} from "@react-navigation/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  useFonts,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
} from "@expo-google-fonts/dm-sans";
import { DMMono_400Regular, DMMono_500Medium } from "@expo-google-fonts/dm-mono";
import { DMSerifDisplay_400Regular, DMSerifDisplay_400Regular_Italic } from "@expo-google-fonts/dm-serif-display";
import { View, StatusBar, StyleSheet } from "react-native";
import { QueryClientProvider } from "@tanstack/react-query";

import useAuthStore from "./src/store/authStore";
import useThemeStore from "./src/store/themeStore";
import { initDB } from "./src/services/db";
import { queryClient } from "./src/config/queryClient";
import { initializeDefaultCategories } from "./src/services/categoryService";
import { configureNotifications, addNotificationTapListener } from "./src/services/notificationService";
import { navigationRef, navigateFromNotification } from "./src/navigation/navigationRef";

import AppNavigator from "./src/navigation/AppNavigator";
import OnboardingScreen from "./src/screens/onboardingscreen/OnboardingScreen";
import SetupScreen from "./src/screens/SetupScreen";
import LockScreen from "./src/screens/LockScreen";
import AppLoader from "./src/components/AppLoader";
import AnimatedSplash from "./src/components/AnimatedSplash";
import { DialogHost } from "./src/components/Dialog";
import { ToastHost } from "./src/components/Toast";
import { SaveDialogHost } from "./src/components/SaveDialog";
import { useAppLock } from "./src/hooks/useAppLock";
import { usePinExpiry } from "./src/hooks/usePinExpiry";
import { startActivityWatcher } from "./src/services/activityWatcher";
import { useNetworkWatcher } from "./src/hooks/useNetworkWatcher";
import { eraseAllData } from "./src/services/resetService";

import * as SplashScreen from "expo-splash-screen";

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 300, fade: true });

const linking = {
  prefixes: ["np.com.kebalbhandari.mywallet://"],
  config: {
    screens: {
      Main: { screens: { Dashboard: "home", Transaction: "activity" } },
      AddTransactionScreen: "add",
      ExchangeRatesScreen: "rates",
    },
  },
};

const MEDIUM_VARIANTS = ["titleLarge", "titleMedium", "titleSmall", "labelLarge", "labelMedium", "labelSmall"];
const paperFonts = configureFonts({
  config: Object.fromEntries(
    Object.keys(MD3LightTheme.fonts)
      .filter((k) => k !== "default")
      .map((k) => [
        k,
        { fontFamily: MEDIUM_VARIANTS.includes(k) ? "DMSans_500Medium" : "DMSans_400Regular", fontWeight: "400" },
      ]),
  ),
});
paperFonts.default = { ...paperFonts.default, fontFamily: "DMSans_400Regular", fontWeight: "400" };

const createPaperTheme = (customTheme) => {
  const base = customTheme.isDark ? MD3DarkTheme : MD3LightTheme;
  return {
    ...base,
    ...customTheme,
    dark: customTheme.isDark,
    roundness: 3,
    colors: { ...base.colors, ...customTheme.colors },
    fonts: paperFonts,
  };
};

startActivityWatcher();

export default function App() {
  const user = useAuthStore((st) => st.user);
  const isLocked = useAuthStore((st) => st.isLocked);
  const { currentTheme } = useThemeStore();
  const [hydrated, setHydrated] = React.useState(useAuthStore.persist.hasHydrated());
  const [dbReady, setDbReady] = React.useState(false);
  const [dbError, setDbError] = React.useState(null);
  const [showOnboarding, setShowOnboarding] = React.useState(null);
  const [splashDone, setSplashDone] = React.useState(false);
  const [setupLeaving, setSetupLeaving] = React.useState(false);
  const [setupEntry, setSetupEntry] = React.useState(null);
  const setupIntro = useSharedValue(0);

  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMMono_400Regular,
    DMMono_500Medium,
    DMSerifDisplay_400Regular,
    DMSerifDisplay_400Regular_Italic,
  });

  useAppLock();
  useNetworkWatcher({ enabled: !!user && !isLocked });
  usePinExpiry({ enabled: !!user && !isLocked && splashDone });

  useEffect(() => {
    if (hydrated) return;
    return useAuthStore.persist.onFinishHydration(() => setHydrated(true));
  }, [hydrated]);

  useEffect(() => {
    (async () => {
      try {
        await initDB();
        setDbReady(true);
      } catch (e) {
        console.error("Database failed to open:", e);
        setDbError(e);
      }
      const viewed = await AsyncStorage.getItem("@viewedOnboarding");
      setShowOnboarding(viewed !== "true");
      configureNotifications().catch(() => {});
    })();
    return addNotificationTapListener(navigateFromNotification);
  }, []);

  useEffect(() => {
    if (!dbReady || !user) return;
    initializeDefaultCategories()
      .then((added) => added && queryClient.invalidateQueries({ queryKey: ["categories"] }))
      .catch((e) => console.warn(e));
  }, [dbReady, user]);

  const paperTheme = React.useMemo(() => createPaperTheme(currentTheme), [currentTheme]);
  const navigationTheme = React.useMemo(() => {
    const { LightTheme, DarkTheme } = adaptNavigationTheme({
      reactNavigationLight: NavigationDefaultTheme,
      reactNavigationDark: NavigationDarkTheme,
      materialLight: paperTheme,
      materialDark: paperTheme,
    });
    return paperTheme.isDark ? DarkTheme : LightTheme;
  }, [paperTheme]);

  const handleOnboardingLeave = (spots) => {
    AsyncStorage.setItem("@viewedOnboarding", "true").catch(() => {});
    setSetupEntry(spots);
  };

  const handleSetupEntered = () => {
    setShowOnboarding(false);
    setSetupEntry(null);
  };

  const handleSetupDone = () => {
    setSetupLeaving(false);
    setupIntro.value = 0;
  };

  const handleForgotPin = async () => {
    await eraseAllData();
    setShowOnboarding(false);
  };

  const ready = dbReady && hydrated && showOnboarding !== null && fontsLoaded;

  // The splash always sits at this one place in the tree. Anywhere else it would be a new splash
  // once the app is ready, and its animation would start over halfway.
  const withSplash = (app) => (
    <View style={{ flex: 1, backgroundColor: paperTheme.colors.background }}>
      <View style={{ flex: 1 }}>{app}</View>
      {!splashDone && (
        <AnimatedSplash key="splash" ready={ready || !!dbError} fontsReady={fontsLoaded} onFinish={() => setSplashDone(true)} />
      )}
    </View>
  );

  if (dbError) {
    return withSplash(
      <PaperProvider theme={paperTheme}>
        <View style={{ flex: 1, backgroundColor: paperTheme.colors.background }}>
          <AppLoader message="Your records could not be opened. Close the app and open it again" />
        </View>
      </PaperProvider>,
    );
  }

  if (!ready) return withSplash(null);

  const covered = !!user && isLocked;
  const settingUp = setupLeaving || (!user && (!showOnboarding || !!setupEntry));
  let content = null;
  if (user) content = <AppNavigator />;
  else if (showOnboarding) content = <OnboardingScreen onLeave={handleOnboardingLeave} intro={setupIntro} />;

  return withSplash(
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <PaperProvider theme={paperTheme}>
            {/* Portals stay inside this view, so the lock screen after it covers them too. */}
            <View
              style={{ flex: 1 }}
              accessibilityElementsHidden={covered}
              importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
            >
              <Portal.Host>
                <SafeAreaView style={{ flex: 1, backgroundColor: paperTheme.colors.background }}>
                  <StatusBar
                    barStyle={paperTheme.isDark ? "light-content" : "dark-content"}
                    backgroundColor={paperTheme.colors.background}
                  />
                  <NavigationContainer ref={navigationRef} theme={navigationTheme} linking={user ? linking : undefined}>
                    {content}
                  </NavigationContainer>
                </SafeAreaView>
              </Portal.Host>
              <ToastHost />
            </View>
            {/* Above the app, so its parts can move in from onboarding and out to Home. */}
            {settingUp && (
              <View style={StyleSheet.absoluteFill} pointerEvents={setupLeaving ? "none" : "auto"}>
                <SetupScreen
                  entry={setupEntry}
                  intro={setupIntro}
                  onEntered={handleSetupEntered}
                  onLeave={() => setSetupLeaving(true)}
                  onDone={handleSetupDone}
                />
              </View>
            )}
            {covered && (
              <View style={StyleSheet.absoluteFill}>
                <LockScreen onForgot={handleForgotPin} show={splashDone} />
              </View>
            )}
            <DialogHost />
            <SaveDialogHost />
          </PaperProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>,
  );
}
