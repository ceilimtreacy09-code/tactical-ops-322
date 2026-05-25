import { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { useRouter } from "expo-router";
import PinPad from "@/src/components/PinPad";
import { useSecurity } from "@/src/context/SecurityContext";
import { useAuth } from "@/src/context/AuthContext";
import { COLORS } from "@/src/theme/colors";

export default function Lock() {
  const router = useRouter();
  const { verifyPin, biometricEnabled, biometricAvailable, tryBiometricUnlock, locked, pinEnabled } = useSecurity();
  const { logout } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (!locked || !pinEnabled) {
      // Already unlocked or no PIN — head back home
      router.replace("/");
      return;
    }
    // Auto-prompt biometric on mount
    if (biometricEnabled && biometricAvailable) {
      tryBiometricUnlock().then((ok) => {
        if (ok) router.replace("/");
      });
    }
  }, [locked, pinEnabled, biometricEnabled, biometricAvailable, tryBiometricUnlock, router]);

  const onPinComplete = async (pin: string) => {
    const ok = await verifyPin(pin);
    if (ok) {
      setError(null);
      setAttempts(0);
      router.replace("/");
    } else {
      const next = attempts + 1;
      setAttempts(next);
      setError(`ACCESS DENIED — ${next}/5 ATTEMPTS`);
      if (next >= 5) {
        Alert.alert(
          "OPERATOR LOCKED OUT",
          "Too many failed attempts. Force extraction required (logout).",
          [
            {
              text: "EXTRACT",
              style: "destructive",
              onPress: async () => {
                await logout();
                router.replace("/login");
              },
            },
          ],
        );
      }
    }
  };

  const onForgotPin = () => {
    Alert.alert(
      "FORGOT PIN?",
      "You'll be logged out. Sign back in with Google to re-enlist.",
      [
        { text: "CANCEL", style: "cancel" },
        {
          text: "EXTRACT",
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/login");
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <PinPad
        title="OPERATOR LOCK"
        subtitle="ENTER 6-DIGIT ACCESS CODE"
        length={6}
        onComplete={onPinComplete}
        onChange={() => setError(null)}
        errorMessage={error}
        showBiometric={biometricEnabled && biometricAvailable}
        onBiometric={async () => {
          const ok = await tryBiometricUnlock();
          if (ok) router.replace("/");
        }}
      />
      <TouchableOpacity testID="forgot-pin-btn" style={styles.forgotBtn} onPress={onForgotPin}>
        <Text style={styles.forgotText}>FORGOT PIN? FORCE EXTRACTION</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  forgotBtn: {
    position: "absolute", bottom: 32, left: 0, right: 0, alignItems: "center",
  },
  forgotText: { color: COLORS.textMuted, fontSize: 11, letterSpacing: 2, fontWeight: "700" },
});
