import { ClerkProvider, useAuth } from "@clerk/clerk-expo";
import { tokenCache } from "@clerk/clerk-expo/token-cache";
import { StripeProvider } from '@stripe/stripe-react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  Orbitron_700Bold,
  Orbitron_900Black,
} from '@expo-google-fonts/orbitron';
import {
  Syne_400Regular,
  Syne_500Medium,
  Syne_600SemiBold,
  Syne_700Bold,
  Syne_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/syne';
import { PortalHost } from '@rn-primitives/portal';
import { useSyncMarket } from '@/features/market/hooks/useSyncMarket';
import AccountStateWatcher from '@/features/auth/components/AccountStateWatcher';
import AppTagReader from '@/features/nfc-claim/components/AppTagReader';
import { BiometricLockGate } from '@/features/security/components/BiometricLockGate';
import { LaunchAnimation } from '@/features/launch/components/LaunchAnimation';
import { useLaunchIntro } from '@/features/launch/hooks/useLaunchIntro';
import { takeOnboarding } from '@/lib/onboarding-gate';
import { retryDelayAuthAware } from '@/lib/queries';
import '../global.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // consider data fresh for 1 min
      // 10 s between retries of "account not created yet", normal backoff otherwise.
      retryDelay: retryDelayAuthAware,
    },
  },
});

function RootNavigator() {
  const { isLoaded, isSignedIn } = useAuth();
  // Keeps prices and cached quotes in step with the active market.
  useSyncMarket();

  // Resolve the display currency before any price renders: `formatPrice` reads
  // the result synchronously, so a price shown before this lands would be stuck
  // in USD until something re-rendered it. Runs alongside Clerk's own restore,
  // inside the spinner the user is already waiting on, and self-limits to 4s so
  // a slow GPS fix can't hold up launch.
  const [currencyReady, setCurrencyReady] = React.useState(false);

  // Syne is the body typeface; Orbitron is the display face the Figma uses for
  // headlines, the wordmark and small caps labels; DM Sans sets numbers and prices. Held behind the same spinner
  // so no screen paints in the system font first; a load error falls through to
  // the system font rather than leaving the user on the spinner.
  const [fontsLoaded, fontError] = useFonts({
    Orbitron_700Bold,
    Orbitron_900Black,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    Syne_400Regular,
    Syne_500Medium,
    Syne_600SemiBold,
    Syne_700Bold,
    Syne_800ExtraBold,
  });

  // The app stayed up: forget any earlier automatic retries, so a later,
  // unrelated failure gets its full budget. (A failing tree is torn down before
  // this fires, so a real fault cannot reset its own counter.)
  React.useEffect(() => {
    const timer = setTimeout(() => {
      autoRetries = 0;
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  // Prices are no longer converted on the device: every amount is shown in the currency the
  // backend priced it in (the selected market's), so there is nothing to resolve before first paint.
  React.useEffect(() => {
    setCurrencyReady(true);
  }, []);

  // A sign-up screen armed the onboarding flag and a session has just gone
  // active (signed out → signed in): show onboarding. Done here, not in each
  // form, because an OAuth deep link or an unmounting screen can overrule a
  // form's own `router.replace`. Cold start with a stored session is not a
  // transition, so it never triggers.
  const pathname = usePathname();
  const pathnameRef = React.useRef(pathname);
  pathnameRef.current = pathname;
  const wasSignedIn = React.useRef<boolean | null>(null);
  React.useEffect(() => {
    if (!isLoaded) return;
    const was = wasSignedIn.current;
    wasSignedIn.current = !!isSignedIn;
    if (was === false && isSignedIn && takeOnboarding()) {
      // After the form's own navigation has settled; skip if it already got there.
      const timer = setTimeout(() => {
        if (!pathnameRef.current.includes('onboarding')) {
          router.replace('/(auth)/onboarding' as never);
        }
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [isLoaded, isSignedIn]);

  // Wait for Clerk to restore the session before evaluating route guards,
  // otherwise signed-in users get bounced to public routes on cold start.
  const appReady = isLoaded && currencyReady && !!(fontsLoaded || fontError);

  // The launch intro plays over this wait (it starts as a copy of the native
  // splash) and fades out once both it and the app are ready, so the first
  // screen is already painted underneath. It keeps one position in the tree
  // whatever `appReady` is, so mounting the navigator never restarts it.
  const intro = useLaunchIntro();

  return (
    <>
    {appReady ? (
    <>
    <Stack
      initialRouteName="index"
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: "#f6f9fc",
        },
      }}
    >
      <Stack.Screen
        name="(tabs)"
        options={{
          headerShown: false,
        }}
      />
      {/* Auth screens stay navigable in any state; the private routes
          (profile, collections) are protected in (tabs)/_layout.tsx. */}
      <Stack.Screen
        name="(auth)"
        options={{
          headerShown: false,
        }}
      />
      {/* Full-screen pushes with no tab bar: claim + verify. The ones that keep
          the tab bar (scan, settings, edit-profile, artists, notifications) live
          in (tabs)/(details) instead. */}
      <Stack.Screen
        name="(routes)"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen name="index" />
    </Stack>
    {/* Reacts to suspended / deleted / invalid-session answers from the API. */}
    {isSignedIn && <AccountStateWatcher />}
    {/* Reads HitBox NFC tags on every screen (Android); a tap opens /verify. */}
    <AppTagReader />
    </>
    ) : intro.visible ? null : (
      <View className="flex-1 items-center justify-center bg-[#f6f9fc]">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    )}
    {/* Biometric lock (Settings → Security): covers the app until the buyer is
        recognised. Under the launch intro, which plays first; it prompts once the intro is gone. */}
    <BiometricLockGate active={!!isSignedIn} ready={appReady && !intro.visible} />
    {intro.visible && (
      <LaunchAnimation
        ready={appReady}
        onFinish={intro.finish}
      />
    )}
    </>
  );
}

/**
 * Catches what would otherwise end the app: expo-router renders this in place of
 * the layout when anything under it throws, and `retry` mounts it again.
 *
 * Added for one rare cold-start failure. Clerk throws "You've added multiple
 * <ClerkProvider> components" when a second provider mounts before the first has
 * cleaned up — and that happens for real when Android starts MainActivity twice
 * in one process (a launch, then a tag link that arrives a moment later with
 * CLEAR_TASK): the old activity is not destroyed for ~2s, so two React roots
 * briefly coexist. Nothing is wrong with the tree, so the fix is to wait for the
 * old one to go and mount again. That case retries by itself, a few times and
 * with a pause (a single immediate retry lands while the old root is still
 * alive), then stops, so a real fault cannot loop. Everything else shows a
 * message and a button instead of closing the app.
 */
const AUTO_RETRY_LIMIT = 4;
const AUTO_RETRY_DELAY_MS = 1500;
let autoRetries = 0;

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const duplicateClerk = /multiple <ClerkProvider>/i.test(error?.message ?? '');
  const retrying = duplicateClerk && autoRetries < AUTO_RETRY_LIMIT;

  React.useEffect(() => {
    if (!retrying) return;
    const timer = setTimeout(() => {
      autoRetries += 1;
      void retry();
    }, AUTO_RETRY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [retrying, retry]);

  return (
    <View className="flex-1 items-center justify-center bg-[#f6f9fc] px-8">
      {retrying ? (
        <ActivityIndicator size="large" color="#2563eb" />
      ) : (
        <>
          <Text className="text-[#111827] text-xl font-black text-center">Something went wrong</Text>
          <Text className="text-[#6b7280] text-center mt-2 mb-6">
            HitBox hit an unexpected problem. Try again.
          </Text>
          <TouchableOpacity
            onPress={() => {
              autoRetries = 0;
              void retry();
            }}
            activeOpacity={0.85}
            className="bg-primary rounded-xl h-12 px-8 items-center justify-center"
          >
            <Text className="text-white font-bold">Try again</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <View className="flex-1">
      <ClerkProvider
        publishableKey={process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!}
        tokenCache={tokenCache}
      >
        <QueryClientProvider client={queryClient}>
          {/* Stripe's payment sheet. The publishable key (pk_…) is public; set in .env. */}
          <StripeProvider
            publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''}
            urlScheme="hitboxstatic"
          >
            <RootNavigator />
          </StripeProvider>
          {/* No floating scan button: tags are read on every screen (AppTagReader
              above). `src/components/ScanFab.tsx` is kept but unused. */}
          <PortalHost />
        </QueryClientProvider>
      </ClerkProvider>
    </View>
  );
}