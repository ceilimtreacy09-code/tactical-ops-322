import React, { useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, Vibration, Platform, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/src/theme/colors";
import { Ionicons } from "@expo/vector-icons";

interface Props {
  length?: number; // default 6
  onComplete: (pin: string) => void;
  onChange?: (pin: string) => void;
  title: string;
  subtitle?: string;
  errorMessage?: string | null;
  showBiometric?: boolean;
  onBiometric?: () => void;
  topActions?: React.ReactNode;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];

export default function PinPad({
  length = 6, onComplete, onChange, title, subtitle, errorMessage,
  showBiometric, onBiometric, topActions,
}: Props) {
  const [pin, setPin] = useState("");

  const press = (k: string) => {
    if (Platform.OS !== "web") Vibration.vibrate(10);
    if (k === "back") {
      const np = pin.slice(0, -1);
      setPin(np);
      onChange?.(np);
      return;
    }
    if (!k) return;
    if (pin.length >= length) return;
    const np = pin + k;
    setPin(np);
    onChange?.(np);
    if (np.length === length) {
      // Use setTimeout so UI updates before callback (which may reset PIN)
      setTimeout(() => {
        onComplete(np);
        setPin("");
      }, 80);
    }
  };

  return (
    <SafeAreaView style={styles.wrap} edges={["top", "bottom"]}>
      {topActions ? <View style={styles.topActions}>{topActions}</View> : null}
      <View style={styles.body}>
        <View style={styles.lockIconWrap}>
          <Ionicons name="lock-closed" size={28} color={COLORS.neonGreen} />
        </View>
        <Text style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}

        {/* dots */}
        <View style={styles.dots}>
          {Array.from({ length }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: i < pin.length ? COLORS.neonGreen : "transparent",
                  borderColor: errorMessage ? COLORS.redAlert : COLORS.border,
                },
              ]}
            />
          ))}
        </View>

        {!!errorMessage && (
          <Text style={styles.errorText} testID="pin-error">{errorMessage}</Text>
        )}

        {/* keypad */}
        <View style={styles.keypad}>
          {KEYS.map((k, i) => {
            if (k === "") {
              if (showBiometric && onBiometric) {
                return (
                  <TouchableOpacity
                    key={i}
                    testID="biometric-btn"
                    style={styles.key}
                    onPress={() => {
                      if (Platform.OS !== "web") Vibration.vibrate(10);
                      onBiometric();
                    }}
                  >
                    <Ionicons name="finger-print" size={28} color={COLORS.neonGreen} />
                  </TouchableOpacity>
                );
              }
              return <View key={i} style={styles.key} />;
            }
            if (k === "back") {
              return (
                <TouchableOpacity
                  key={i}
                  testID="pin-back"
                  style={styles.key}
                  onPress={() => press("back")}
                >
                  <Ionicons name="backspace-outline" size={26} color={COLORS.textSecondary} />
                </TouchableOpacity>
              );
            }
            return (
              <TouchableOpacity
                key={i}
                testID={`pin-key-${k}`}
                style={styles.key}
                onPress={() => press(k)}
                activeOpacity={0.7}
              >
                <Text style={styles.keyText}>{k}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: COLORS.bg },
  topActions: { paddingHorizontal: 20, paddingTop: 12 },
  body: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  lockIconWrap: {
    width: 60, height: 60, borderWidth: 1, borderColor: COLORS.neonGreen,
    alignItems: "center", justifyContent: "center", marginBottom: 18,
  },
  title: { color: COLORS.white, fontSize: 22, fontWeight: "900", letterSpacing: 3, textAlign: "center" },
  subtitle: { color: COLORS.textSecondary, fontSize: 12, letterSpacing: 1.5, marginTop: 8, textAlign: "center" },
  dots: { flexDirection: "row", gap: 12, marginTop: 28 },
  dot: { width: 16, height: 16, borderWidth: 1 },
  errorText: { color: COLORS.redAlert, fontSize: 11, letterSpacing: 2, fontWeight: "700", marginTop: 16 },
  keypad: {
    marginTop: 40, width: 280, flexDirection: "row", flexWrap: "wrap",
    justifyContent: "space-between", rowGap: 12,
  },
  key: {
    width: 80, height: 64, borderWidth: 1, borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    alignItems: "center", justifyContent: "center",
  },
  keyText: { color: COLORS.white, fontSize: 24, fontWeight: "800", letterSpacing: 1 },
});
