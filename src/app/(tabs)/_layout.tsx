import { useAuth, useUser } from "@clerk/clerk-expo";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { router, Tabs, usePathname } from "expo-router";
import {
  House,
  Layers,
  // ScanLine, // Scan button hidden (see TAB_ITEMS)
  ShoppingBag,
  UserRound,
} from "lucide-react-native";
import React, { useRef, useState } from "react";
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import SignInPopup from "@/components/auth/SignInPopup";

/**
 * Tabs whose screens can't work without a Clerk session. They stay **visible**
 * while signed out so a guest can see what the app offers; pressing one opens
 * the sign-in popup instead of loading the screen, and the press is replayed
 * once a session exists.
 */
const GATED_TABS = {
  collections: {
    href: "/(tabs)/collections",
    title: "Sign in to see your collection",
    description:
      "Every item you claim lands in your collection. Sign in to open it.",
  },
  profile: {
    href: "/(tabs)/profile",
    title: "Sign in to view your profile",
    description: "Sign in to manage your HitBox profile, rewards and settings.",
  },
} as const;

type GatedTab = keyof typeof GATED_TABS;

/**
 * Tabs that own a nested Stack (`marketplace/[tourId]`,
 * `collections/view-collection`).
 *
 * Pressing the tab you're already on is a no-op by default: React Navigation
 * jumps to an already-focused tab without touching its stack, so a product
 * detail pushed on top of the Marketplace list just stays there and the tab
 * looks broken. These pop the nested stack back to the tab's own root instead.
 *
 * `pathname` is the route as `usePathname()` reports it (group segments
 * stripped); `root` is the href to pop back to.
 */
const NESTED_TABS = {
  collections: { pathname: "/collections", root: "/(tabs)/collections" },
  discover: { pathname: "/discover", root: "/(tabs)/discover" },
  marketplace: { pathname: "/marketplace", root: "/(tabs)/marketplace" },
} as const;

type NestedTab = keyof typeof NESTED_TABS;

const isGated = (name: string): name is GatedTab => name in GATED_TABS;
const isNested = (name: string): name is NestedTab => name in NESTED_TABS;

// Order, labels and icons follow the Figma "Floating navigation": Scan is the
// last item, not a raised centre button.
const TAB_ITEMS = [
  { key: "discover", label: "Discover", a11y: "Discover", Icon: House },
  { key: "collections", label: "My Collection", a11y: "My Collections", Icon: Layers },
  { key: "marketplace", label: "Market", a11y: "Marketplace", Icon: ShoppingBag },
  { key: "profile", label: "Profile", a11y: "Profile", Icon: UserRound },
  // Scan is hidden: tags are read on every screen (AppTagReader in the root
  // layout). The /scan route stays for "Verify authenticity". To bring the
  // button back, uncomment this and the ScanLine import.
  // { key: "scan", label: "Scan", a11y: "Scan NFC Tag", Icon: ScanLine },
] as const;

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];

interface FloatingTabBarProps extends TabBarProps {
  onGatedTabPress: (name: GatedTab) => void;
}

/**
 * True only on iOS 26+ with the native glass module present. Guarded because a
 * dev build made before `expo-glass-effect` was added would throw on the call;
 * the frosted fallback is used in that case.
 */
const HAS_LIQUID_GLASS = (() => {
  if (Platform.OS !== "ios") return false;
  try {
    return isLiquidGlassAvailable();
  } catch {
    return false;
  }
})();

const ACTIVE = "#42526c";
const INACTIVE = "#6b7280";

/**
 * The signed-in user's photo, in a circle, in place of the Profile icon. The ring
 * takes the tab's active/inactive colour so it still reads as selected. If the
 * image can't load, the plain icon comes back.
 */
function ProfileAvatar({
  uri,
  color,
  focused,
}: {
  uri: string;
  color: string;
  focused: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <UserRound color={color} size={21} strokeWidth={focused ? 2 : 1.75} />;
  }
  return (
    <Image
      source={{ uri }}
      onError={() => setFailed(true)}
      accessibilityIgnoresInvertColors
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: focused ? 2 : 1.5,
        borderColor: color,
        backgroundColor: "#e5e7eb",
      }}
    />
  );
}

function FloatingTabBar({
  state,
  navigation,
  onGatedTabPress,
}: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const avatarUri = isSignedIn ? user?.imageUrl : undefined;
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const currentRouteName = state.routes[state.index]?.name ?? "";

  return (
    <View
      pointerEvents="box-none"
      style={[styles.tabBarWrapper, { paddingBottom: insets.bottom }]}
    >
      {HAS_LIQUID_GLASS ? (
        // iOS 26+: the real system Liquid Glass — live refraction of whatever
        // scrolls underneath, with Apple's own highlights and edge.
        <GlassView
          glassEffectStyle="regular"
          colorScheme="light"
          style={[StyleSheet.absoluteFill, styles.glass]}
        />
      ) : (
        <>
          {/* No system glass here (Android, iOS < 26): a frosted approximation —
              blur, a milky tint, and a specular sheen that is brightest at the
              top edge and fades out, like light catching curved glass. */}
          <BlurView
            intensity={Platform.OS === "ios" ? 60 : 90}
            tint="light"
            style={[StyleSheet.absoluteFill, styles.glass]}
          />
          <LinearGradient
            colors={[
              "rgba(255,255,255,0.75)",
              "rgba(255,255,255,0.18)",
              "rgba(255,255,255,0.05)",
            ]}
            locations={[0, 0.45, 1]}
            style={[StyleSheet.absoluteFill, styles.glass]}
            pointerEvents="none"
          />
          <View pointerEvents="none" style={styles.topHighlight} />
        </>
      )}
      <View style={styles.tabButtonsRow}>
        {TAB_ITEMS.map((tab) => {
          const route = state.routes.find(
            (r) =>
              r.name === tab.key ||
              r.name === `${tab.key}/index` ||
              r.name.startsWith(tab.key)
          );
          const routeTargetName = route?.name ?? tab.key;

          const isFocused =
            currentRouteName === tab.key ||
            currentRouteName === `${tab.key}/index` ||
            currentRouteName.startsWith(tab.key);

          const { label, a11y, Icon } = tab;

          const onPress = () => {
            if (isGated(tab.key) && !isSignedIn) {
              onGatedTabPress(tab.key);
              return;
            }

            if (isNested(tab.key)) {
              const { pathname: tabPath, root } = NESTED_TABS[tab.key];
              if (pathnameRef.current.startsWith(`${tabPath}/`)) {
                router.dismissTo(root);
                return;
              }
            }

            if (route) {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(routeTargetName);
              }
            } else {
              navigation.navigate(tab.key as any);
            }
          };

          const onLongPress = () => {
            if (route) {
              navigation.emit({
                type: "tabLongPress",
                target: route.key,
              });
            }
          };

          const color = isFocused ? ACTIVE : INACTIVE;

          return (
            <TouchableOpacity
              key={tab.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={a11y}
              activeOpacity={0.7}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tabButton}
            >
              {tab.key === "profile" && avatarUri ? (
                <ProfileAvatar uri={avatarUri} color={color} focused={isFocused} />
              ) : (
                <Icon color={color} size={21} strokeWidth={isFocused ? 2 : 1.75} />
              )}
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  {
                    color,
                    fontFamily: isFocused ? "Syne_700Bold" : "Syne_500Medium",
                  },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  const [gatedTab, setGatedTab] = useState<GatedTab | null>(null);
  const targetRef = useRef<GatedTab | null>(null);

  const handleGatedTabPress = (name: GatedTab) => {
    targetRef.current = name;
    setGatedTab(name);
  };

  return (
    <>
      <Tabs
        backBehavior="history"
        tabBar={(props: any) => (
          <FloatingTabBar
            {...props}
            onGatedTabPress={handleGatedTabPress}
          />
        )}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="discover"
          options={{
            title: "Discover",
            popToTopOnBlur: true,
          }}
        />

        <Tabs.Screen
          name="collections"
          options={{
            title: "My Collections",
            popToTopOnBlur: true,
          }}
        />

        {/* No button (see TAB_ITEMS); still reachable at /scan. */}
        <Tabs.Screen
          name="scan"
          options={{
            title: "Scan",
            href: null,
          }}
        />

        <Tabs.Screen
          name="marketplace"
          options={{
            title: "Marketplace",
            popToTopOnBlur: true,
          }}
        />

        {/* Pushed screens that keep the tab bar */}
        <Tabs.Screen name="(details)" options={{ href: null }} />

        <Tabs.Screen
          name="profile"
          options={{
            title: "Profile",
          }}
        />
      </Tabs>

      <SignInPopup
        open={!!gatedTab}
        onOpenChange={(open) => {
          if (!open) setGatedTab(null);
        }}
        title={gatedTab ? GATED_TABS[gatedTab].title : undefined}
        description={gatedTab ? GATED_TABS[gatedTab].description : undefined}
        onSignedIn={() => {
          const target = targetRef.current;
          targetRef.current = null;
          setGatedTab(null);
          if (target) router.push(GATED_TABS[target].href);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // Docked to the bottom edge, 10px in from each side (371 of 390 in the Figma).
  tabBarWrapper: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 0,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: "#dbeafe",
    overflow: "hidden",
    // iOS gets a real gaussian blur from BlurView, so the Figma's 57% white
    // fill works as-is. Android's BlurView is far weaker, so the content
    // scrolling behind would stay legible through it — the opacity has to come
    // from the fill instead. Real Liquid Glass supplies its own material, so
    // it gets no fill at all.
    backgroundColor: HAS_LIQUID_GLASS
      ? "transparent"
      : Platform.select({
          ios: "rgba(255, 255, 255, 0.57)",
          default: "rgba(255, 255, 255, 0.92)",
        }),
  },
  // 1px bright rim along the curved top edge of the fallback glass.
  topHighlight: {
    position: "absolute",
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.9)",
  },
  glass: {
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    overflow: "hidden",
  },
  tabButtonsRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 64,
    paddingHorizontal: 9,
  },
  tabButton: {
    flex: 1,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabLabel: {
    fontSize: 9.5,
    textAlign: "center",
  },
});
