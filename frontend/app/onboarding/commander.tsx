import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import { onboardingStore } from "@/src/state/onboarding";
import { apiFetch } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { Ionicons } from "@expo/vector-icons";

const COMMANDERS = [
  {
    key: "IRON_GENERAL",
    title: "IRON GENERAL",
    style: "AGGRESSIVE // RUTHLESS",
    blurb: "Demands max effort. Zero tolerance for excuses. Calls you out, hard.",
  },
  {
    key: "STRATEGIST",
    title: "THE STRATEGIST",
    style: "CALM // ANALYTICAL",
    blurb: "Breaks problems into phases. Provides clinical, methodical guidance.",
  },
  {
    key: "VETERAN",
    title: "THE VETERAN",
    style: "WISE // ENDURING",
    blurb: "Seen it all. Speaks with quiet authority. Long-game wisdom.",
  },
  {
    key: "TITAN_CMDR",
    title: "TITAN",
    style: "STRENGTH // INTENSITY",
    blurb: "Gym-floor mentality. Loud. Brutal. Forge iron, break limits.",
  },
  {
    key: "SHADOW",
    title: "SHADOW",
    style: "STEALTH // MINIMALIST",
    blurb: "Clipped, cryptic, focused. Pure signal. No noise.",
  },
] as const;

export default function Commander() {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { refreshUser } = useAuth();

  const finish = async () => {
    if (!selected) return;
    onboardingStore.set({ commander: selected });
    const draft = onboardingStore.get();
    if (
      !draft.codename || !draft.age || !draft.height_cm || !draft.weight_kg ||
      !draft.fitness_level || !draft.goal || !draft.doctrine || !draft.commander
    ) {
      Alert.alert("INCOMPLETE", "Restart enlistment.");
      router.replace("/onboarding/enlistment");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/operator/onboard", {
        method: "POST",
        body: JSON.stringify(draft),
      });
      await refreshUser();
      onboardingStore.reset();
      router.replace("/(tabs)/command");
    } catch (e: any) {
      Alert.alert("ENLISTMENT FAILED", e?.message || "Unknown error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.step}>STEP 03 / 03</Text>
        <Text style={styles.title}>ASSIGN{"\n"}AI COMMANDER</Text>
        <Text style={styles.subtitle}>YOUR COMMANDER DICTATES TONE, MISSIONS, AND DISCIPLINE.</Text>

        <View style={{ marginTop: 18, gap: 14 }}>
          {COMMANDERS.map((c) => {
            const active = selected === c.key;
            return (
              <TouchableOpacity
                key={c.key}
                testID={`commander-${c.key.toLowerCase()}`}
                onPress={() => setSelected(c.key)}
                activeOpacity={0.85}
              >
                <TacticalCard borderColor={active ? COLORS.neonGreen : undefined} style={{ padding: 18 }}>
                  <View style={styles.head}>
                    <View style={[styles.iconWrap, { borderColor: active ? COLORS.neonGreen : COLORS.border }]}>
                      <Ionicons
                        name="person-circle-outline"
                        size={28}
                        color={active ? COLORS.neonGreen : COLORS.textSecondary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: active ? COLORS.neonGreen : COLORS.white }]}>
                        {c.title}
                      </Text>
                      <Text style={styles.cardStyle}>{c.style}</Text>
                    </View>
                    {active && <Ionicons name="checkmark-circle" size={22} color={COLORS.neonGreen} />}
                  </View>
                  <Text style={styles.blurb}>{c.blurb}</Text>
                </TacticalCard>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          testID="finish-onboarding-btn"
          style={[styles.cta, (!selected || loading) && styles.ctaDisabled]}
          disabled={!selected || loading}
          onPress={finish}
        >
          <Text style={styles.ctaText}>{loading ? "DEPLOYING..." : "DEPLOY OPERATOR"}</Text>
          <Ionicons name="rocket" size={18} color={COLORS.bg} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 60 },
  step: { color: COLORS.amber, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  title: { color: COLORS.white, fontSize: 36, fontWeight: "900", letterSpacing: 2, marginTop: 6, lineHeight: 40 },
  subtitle: { color: COLORS.neonGreen, fontSize: 11, letterSpacing: 2, marginTop: 8, fontWeight: "600" },
  head: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 10 },
  iconWrap: { width: 48, height: 48, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 22, fontWeight: "900", letterSpacing: 2 },
  cardStyle: { color: COLORS.amber, fontSize: 10, letterSpacing: 2, fontWeight: "700", marginTop: 2 },
  blurb: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  cta: {
    backgroundColor: COLORS.neonGreen, padding: 18, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 10, marginTop: 28,
  },
  ctaDisabled: { backgroundColor: COLORS.tacticalOlive, opacity: 0.6 },
  ctaText: { color: COLORS.bg, fontSize: 15, fontWeight: "900", letterSpacing: 3 },
});
