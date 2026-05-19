import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS, DOCTRINE_COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import { onboardingStore } from "@/src/state/onboarding";
import { Ionicons } from "@expo/vector-icons";

const DOCTRINES = [
  {
    key: "RECON",
    title: "RECON",
    tagline: "ENDURANCE // MOBILITY",
    blurb: "Distance running, ruck marches, stamina protocols. Move further than the enemy.",
    icon: "trail-sign-outline",
  },
  {
    key: "TITAN",
    title: "TITAN",
    tagline: "STRENGTH // HYPERTROPHY",
    blurb: "Weighted lifts, explosive power, raw force. Forge iron under load.",
    icon: "barbell-outline",
  },
  {
    key: "GHOST",
    title: "GHOST",
    tagline: "DISCIPLINE // MINIMALISM",
    blurb: "Habit systems, dopamine detox, strict routines. Silence is your edge.",
    icon: "eye-off-outline",
  },
  {
    key: "WARLORD",
    title: "WARLORD",
    tagline: "ELITE // HARDCORE",
    blurb: "No-excuse environment, brutal progression, max intensity. Failure = punishment.",
    icon: "skull-outline",
  },
] as const;

export default function Doctrine() {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);

  const next = () => {
    if (!selected) return;
    onboardingStore.set({ doctrine: selected });
    router.push("/onboarding/commander");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.step}>STEP 02 / 03</Text>
        <Text style={styles.title}>SELECT{"\n"}TRAINING DOCTRINE</Text>
        <Text style={styles.subtitle}>YOUR DOCTRINE SHAPES MISSIONS, UI, AND COMMAND INTENSITY.</Text>

        <View style={{ marginTop: 18, gap: 14 }}>
          {DOCTRINES.map((d) => {
            const active = selected === d.key;
            const accent = DOCTRINE_COLORS[d.key];
            return (
              <TouchableOpacity
                key={d.key}
                testID={`doctrine-${d.key.toLowerCase()}`}
                activeOpacity={0.85}
                onPress={() => setSelected(d.key)}
              >
                <TacticalCard borderColor={active ? accent : undefined} style={{ padding: 18 }}>
                  <View style={styles.cardHead}>
                    <View style={[styles.iconWrap, { borderColor: accent }]}>
                      <Ionicons name={d.icon as any} size={26} color={accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: active ? accent : COLORS.white }]}>
                        {d.title}
                      </Text>
                      <Text style={[styles.cardTag, { color: accent }]}>{d.tagline}</Text>
                    </View>
                    {active && <Ionicons name="checkmark-circle" size={24} color={accent} />}
                  </View>
                  <Text style={styles.cardBlurb}>{d.blurb}</Text>
                </TacticalCard>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          testID="doctrine-continue-btn"
          style={[styles.cta, !selected && styles.ctaDisabled]}
          disabled={!selected}
          onPress={next}
        >
          <Text style={styles.ctaText}>ASSIGN COMMANDER</Text>
          <Ionicons name="arrow-forward" size={18} color={COLORS.bg} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 60 },
  step: { color: COLORS.amber, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  title: {
    color: COLORS.white, fontSize: 36, fontWeight: "900", letterSpacing: 2,
    marginTop: 6, lineHeight: 40,
  },
  subtitle: {
    color: COLORS.neonGreen, fontSize: 11, letterSpacing: 2, marginTop: 8, fontWeight: "600",
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 10 },
  iconWrap: {
    width: 48, height: 48, borderWidth: 1, alignItems: "center", justifyContent: "center",
  },
  cardTitle: { fontSize: 24, fontWeight: "900", letterSpacing: 3 },
  cardTag: { fontSize: 11, letterSpacing: 2, fontWeight: "700", marginTop: 2 },
  cardBlurb: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  cta: {
    backgroundColor: COLORS.neonGreen, padding: 18, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 10, marginTop: 28,
  },
  ctaDisabled: { backgroundColor: COLORS.tacticalOlive, opacity: 0.6 },
  ctaText: { color: COLORS.bg, fontSize: 15, fontWeight: "900", letterSpacing: 3 },
});
