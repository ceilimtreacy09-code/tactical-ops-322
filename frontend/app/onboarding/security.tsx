import { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/src/theme/colors";
import PinPad from "@/src/components/PinPad";
import TacticalCard from "@/src/components/TacticalCard";
import { useSecurity } from "@/src/context/SecurityContext";
import { useAuth } from "@/src/context/AuthContext";
import { onboardingStore } from "@/src/state/onboarding";
import { apiFetch } from "@/src/api/client";
import { Ionicons } from "@expo/vector-icons";

type Phase = "create" | "confirm";

export default function SecuritySetup() {
  const router = useRouter();
  const { setPin, toggleBiometric, biometricAvailable } = useSecurity();
  const { refreshUser } = useAuth();
  const [phase, setPhase] = useState<Phase>("create");
  const [first, setFirst] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const finalize = async (pin: string, enableBiometric: boolean) => {
    setSubmitting(true);
    try {
      // Set PIN locally
      await setPin(pin);
      // Try to enable biometric if requested + available
      if (enableBiometric && biometricAvailable) {
        await toggleBiometric(true);
      }
      // Now call backend onboard with the draft
      const draft = onboardingStore.get();
      if (!draft.codename || !draft.doctrine || !draft.commander) {
        Alert.alert("INCOMPLETE", "Restart enlistment.");
        router.replace("/onboarding/enlistment");
        return;
      }
      await apiFetch("/operator/onboard", {
        method: "POST",
        body: JSON.stringify(draft),
      });
      await refreshUser();
      onboardingStore.reset();
      router.replace("/(tabs)/command");
    } catch (e: any) {
      Alert.alert("DEPLOYMENT FAILED", e?.message || "Unknown error");
    } finally {
      setSubmitting(false);
    }
  };

  const onComplete = (pin: string) => {
    if (phase === "create") {
      setFirst(pin);
      setPhase("confirm");
      setError(null);
    } else {
      if (pin !== first) {
        setError("CODE MISMATCH — RESTART SEQUENCE");
        setPhase("create");
        setFirst("");
        return;
      }
      // Ask about biometric if available
      if (biometricAvailable) {
        Alert.alert(
          "BIOMETRIC AUTH",
          "Enable Face ID / fingerprint as a faster unlock method?",
          [
            { text: "SKIP", style: "cancel", onPress: () => finalize(pin, false) },
            { text: "ENABLE", onPress: () => finalize(pin, true) },
          ],
        );
      } else {
        finalize(pin, false);
      }
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView edges={["top"]} style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <Text style={styles.step}>STEP 04 / 04</Text>
        <Text style={styles.title}>SECURITY PROTOCOL</Text>
        <Text style={styles.subtitle}>SET YOUR OPERATOR ACCESS CODE.</Text>

        <TacticalCard style={{ marginTop: 12 }} borderColor={COLORS.amber}>
          <View style={styles.infoRow}>
            <Ionicons name="shield-checkmark" size={16} color={COLORS.amber} />
            <Text style={styles.infoText}>
              A 6-DIGIT PIN PROTECTS YOUR INTEL. AUTO-LOCK ENGAGES AFTER 5 MIN IDLE.
            </Text>
          </View>
        </TacticalCard>
      </SafeAreaView>

      <PinPad
        title={phase === "create" ? "CREATE PIN" : "CONFIRM PIN"}
        subtitle={
          phase === "create"
            ? "6 DIGITS // DO NOT FORGET"
            : "RE-ENTER TO LOCK IN"
        }
        length={6}
        onComplete={onComplete}
        onChange={() => setError(null)}
        errorMessage={error}
      />

      {submitting && (
        <View style={styles.submittingOverlay}>
          <Text style={styles.submittingText}>DEPLOYING OPERATOR...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { color: COLORS.amber, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  title: { color: COLORS.white, fontSize: 32, fontWeight: "900", letterSpacing: 2, marginTop: 6 },
  subtitle: { color: COLORS.neonGreen, fontSize: 11, letterSpacing: 2, marginTop: 6, fontWeight: "600" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoText: { color: COLORS.textSecondary, fontSize: 11, flex: 1, letterSpacing: 1, lineHeight: 16 },
  submittingOverlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(10,10,10,0.92)",
    alignItems: "center", justifyContent: "center",
  },
  submittingText: { color: COLORS.neonGreen, fontSize: 14, letterSpacing: 3, fontWeight: "900" },
});
