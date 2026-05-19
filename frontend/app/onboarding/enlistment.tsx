import { useState } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import { onboardingStore } from "@/src/state/onboarding";
import { Ionicons } from "@expo/vector-icons";

const FITNESS_LEVELS = ["RECRUIT", "SOLDIER", "ELITE"];
const GOALS = [
  { key: "fat_loss", label: "FAT LOSS" },
  { key: "combat_conditioning", label: "COMBAT CONDITIONING" },
  { key: "muscle_gain", label: "MUSCLE GAIN" },
  { key: "discipline_rebuild", label: "DISCIPLINE REBUILD" },
  { key: "endurance", label: "ENDURANCE" },
  { key: "tactical_athlete", label: "TACTICAL ATHLETE" },
  { key: "mental_toughness", label: "MENTAL TOUGHNESS" },
];

export default function Enlistment() {
  const router = useRouter();
  const [codename, setCodename] = useState("");
  const [age, setAge] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [fitness, setFitness] = useState<string | null>(null);
  const [goal, setGoal] = useState<string | null>(null);

  const valid = codename && age && height && weight && fitness && goal;

  const next = () => {
    if (!valid) return;
    onboardingStore.set({
      codename: codename.trim().toUpperCase(),
      age: parseInt(age, 10),
      height_cm: parseFloat(height),
      weight_kg: parseFloat(weight),
      fitness_level: fitness!,
      goal: goal!,
    });
    router.push("/onboarding/doctrine");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: COLORS.bg }}
    >
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.step}>STEP 01 / 03</Text>
            <Text style={styles.title}>OPERATOR{"\n"}ENLISTMENT</Text>
            <Text style={styles.subtitle}>COMBAT ASSESSMENT // MISSION READINESS EVALUATION</Text>
          </View>

          <TacticalCard style={{ marginBottom: 14 }}>
            <Text style={styles.fieldLabel}>CODENAME</Text>
            <TextInput
              testID="codename-input"
              style={styles.input}
              value={codename}
              onChangeText={setCodename}
              placeholder="GHOST-01"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
            />
          </TacticalCard>

          <View style={styles.row}>
            <TacticalCard style={styles.half}>
              <Text style={styles.fieldLabel}>AGE</Text>
              <TextInput
                testID="age-input"
                style={styles.input}
                value={age}
                onChangeText={setAge}
                keyboardType="number-pad"
                placeholder="28"
                placeholderTextColor={COLORS.textMuted}
              />
            </TacticalCard>
            <TacticalCard style={styles.half}>
              <Text style={styles.fieldLabel}>HEIGHT (CM)</Text>
              <TextInput
                testID="height-input"
                style={styles.input}
                value={height}
                onChangeText={setHeight}
                keyboardType="decimal-pad"
                placeholder="180"
                placeholderTextColor={COLORS.textMuted}
              />
            </TacticalCard>
          </View>

          <TacticalCard style={{ marginBottom: 14 }}>
            <Text style={styles.fieldLabel}>WEIGHT (KG)</Text>
            <TextInput
              testID="weight-input"
              style={styles.input}
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholder="78"
              placeholderTextColor={COLORS.textMuted}
            />
          </TacticalCard>

          <Text style={styles.sectionLabel}>FITNESS BASELINE</Text>
          <View style={styles.chipRow}>
            {FITNESS_LEVELS.map((f) => (
              <TouchableOpacity
                key={f}
                testID={`fitness-${f.toLowerCase()}`}
                onPress={() => setFitness(f)}
                style={[styles.chip, fitness === f && styles.chipActive]}
              >
                <Text style={[styles.chipText, fitness === f && styles.chipTextActive]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionLabel}>OPERATIONAL FOCUS</Text>
          <View style={styles.chipRow}>
            {GOALS.map((g) => (
              <TouchableOpacity
                key={g.key}
                testID={`goal-${g.key}`}
                onPress={() => setGoal(g.key)}
                style={[styles.chip, goal === g.key && styles.chipActive]}
              >
                <Text style={[styles.chipText, goal === g.key && styles.chipTextActive]}>
                  {g.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            testID="enlistment-continue-btn"
            style={[styles.cta, !valid && styles.ctaDisabled]}
            disabled={!valid}
            onPress={next}
          >
            <Text style={styles.ctaText}>PROCEED TO DOCTRINE</Text>
            <Ionicons name="arrow-forward" size={18} color={COLORS.bg} />
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 60 },
  header: { marginBottom: 22 },
  step: { color: COLORS.amber, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  title: {
    color: COLORS.white, fontSize: 38, fontWeight: "900", letterSpacing: 2,
    marginTop: 6, lineHeight: 40,
  },
  subtitle: {
    color: COLORS.neonGreen, fontSize: 11, letterSpacing: 2, marginTop: 8, fontWeight: "600",
  },
  fieldLabel: {
    color: COLORS.neonGreen, fontSize: 11, letterSpacing: 2, fontWeight: "700", marginBottom: 8,
  },
  input: {
    color: COLORS.white, fontSize: 22, fontWeight: "700", padding: 0, letterSpacing: 1,
  },
  row: { flexDirection: "row", gap: 12, marginBottom: 14 },
  half: { flex: 1 },
  sectionLabel: {
    color: COLORS.white, fontSize: 13, letterSpacing: 3, fontWeight: "800",
    marginTop: 12, marginBottom: 10,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: {
    borderWidth: 1, borderColor: COLORS.border, paddingVertical: 10, paddingHorizontal: 14,
    backgroundColor: COLORS.card,
  },
  chipActive: { borderColor: COLORS.neonGreen, backgroundColor: COLORS.tacticalOlive },
  chipText: { color: COLORS.textSecondary, fontSize: 12, letterSpacing: 1.5, fontWeight: "700" },
  chipTextActive: { color: COLORS.white },
  cta: {
    backgroundColor: COLORS.neonGreen, padding: 18, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 10, marginTop: 24,
  },
  ctaDisabled: { backgroundColor: COLORS.tacticalOlive, opacity: 0.6 },
  ctaText: { color: COLORS.bg, fontSize: 15, fontWeight: "900", letterSpacing: 3 },
});
