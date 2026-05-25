import { useEffect } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/context/AuthContext";
import { useSecurity } from "@/src/context/SecurityContext";
import { COLORS } from "@/src/theme/colors";

export default function Index() {
  const { user, loading } = useAuth();
  const { locked, pinEnabled, initializing } = useSecurity();
  const router = useRouter();

  useEffect(() => {
    if (loading || initializing) return;
    if (!user) {
      router.replace("/login");
    } else if (pinEnabled && locked) {
      router.replace("/lock");
    } else if (!user.onboarded) {
      router.replace("/onboarding/enlistment");
    } else {
      router.replace("/(tabs)/command");
    }
  }, [user, loading, locked, pinEnabled, initializing, router]);

  return (
    <View style={styles.container} testID="splash-screen">
      <Text style={styles.brand}>IRON CORPS</Text>
      <Text style={styles.tag}>DISCIPLINE BEFORE MOTIVATION</Text>
      <ActivityIndicator color={COLORS.neonGreen} style={{ marginTop: 32 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    color: COLORS.white,
    fontSize: 44,
    fontWeight: "900",
    letterSpacing: 6,
  },
  tag: {
    color: COLORS.neonGreen,
    fontSize: 12,
    letterSpacing: 4,
    marginTop: 8,
  },
});
