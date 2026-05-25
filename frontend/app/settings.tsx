import { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Switch, Modal, Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, Stack } from "expo-router";
import { COLORS, DOCTRINE_COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import PinPad from "@/src/components/PinPad";
import { useAuth } from "@/src/context/AuthContext";
import { useSecurity } from "@/src/context/SecurityContext";
import { apiFetch } from "@/src/api/client";
import { Ionicons } from "@expo/vector-icons";

interface SessionInfo {
  expires_at: string;
  seconds_remaining: number;
  days_remaining: number;
  expiring_soon: boolean;
}

export default function Settings() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const {
    pinEnabled, biometricEnabled, biometricAvailable,
    setPin, verifyPin, toggleBiometric, lockNow, clearSecurity,
  } = useSecurity();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [changingPin, setChangingPin] = useState(false);
  const [pinPhase, setPinPhase] = useState<"verify" | "new" | "confirm">("verify");
  const [tempNewPin, setTempNewPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch("/auth/session-info").then(setSession).catch(() => {});
  }, []);

  const confirmLogout = () => {
    Alert.alert(
      "CONFIRM EXTRACTION",
      "End operator session and return to enlistment? Discipline progress will resume on next login.",
      [
        { text: "ABORT", style: "cancel" },
        {
          text: "EXTRACT",
          style: "destructive",
          onPress: async () => {
            await logout();
            await clearSecurity();
            router.replace("/login");
          },
        },
      ],
    );
  };

  const onToggleBiometric = async (val: boolean) => {
    const ok = await toggleBiometric(val);
    if (val && !ok) {
      Alert.alert("BIOMETRIC UNAVAILABLE", "Hardware not detected or not enrolled. Set up Face ID / fingerprint in your device settings first.");
    }
  };

  const startChangePin = () => {
    if (!pinEnabled) {
      // No PIN set yet — go straight to creating
      setPinPhase("new");
      setTempNewPin("");
      setPinError(null);
      setChangingPin(true);
      return;
    }
    setPinPhase("verify");
    setTempNewPin("");
    setPinError(null);
    setChangingPin(true);
  };

  const onPinPadComplete = async (pin: string) => {
    if (pinPhase === "verify") {
      const ok = await verifyPin(pin);
      if (!ok) {
        setPinError("WRONG PIN");
        return;
      }
      setPinError(null);
      setPinPhase("new");
    } else if (pinPhase === "new") {
      setTempNewPin(pin);
      setPinPhase("confirm");
      setPinError(null);
    } else {
      if (pin !== tempNewPin) {
        setPinError("MISMATCH — RESTART");
        setPinPhase("new");
        setTempNewPin("");
        return;
      }
      await setPin(pin);
      setChangingPin(false);
      Alert.alert("PIN UPDATED", "New access code locked in.");
    }
  };

  const accent = user?.doctrine ? DOCTRINE_COLORS[user.doctrine] || COLORS.neonGreen : COLORS.neonGreen;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity testID="settings-back-btn" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.title}>OPERATOR FILE</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
          {/* OPERATOR INFO */}
          <TacticalCard style={{ marginBottom: 14 }}>
            <View style={styles.opHead}>
              <View style={[styles.avatar, { borderColor: accent }]}>
                <Ionicons name="person" size={28} color={accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.opCodename}>{user?.codename || user?.name}</Text>
                <Text style={[styles.opRank, { color: accent }]}>{user?.rank} • {user?.doctrine}</Text>
                <Text style={styles.opEmail}>{user?.email}</Text>
              </View>
            </View>
          </TacticalCard>

          {/* SECURITY */}
          <Text style={styles.sectionLabel}>SECURITY</Text>

          <SettingRow
            icon="keypad"
            label="ACCESS PIN"
            value={pinEnabled ? "ACTIVE" : "INACTIVE"}
            valueColor={pinEnabled ? COLORS.neonGreen : COLORS.redAlert}
            onPress={startChangePin}
            testID="change-pin-row"
            rightLabel={pinEnabled ? "CHANGE" : "SET UP"}
          />

          <SettingRow
            icon="finger-print"
            label="BIOMETRIC UNLOCK"
            value={biometricEnabled ? "ENABLED" : biometricAvailable ? "AVAILABLE" : "UNAVAILABLE"}
            valueColor={biometricEnabled ? COLORS.neonGreen : COLORS.textSecondary}
            right={
              <Switch
                testID="biometric-switch"
                value={biometricEnabled}
                onValueChange={onToggleBiometric}
                disabled={!biometricAvailable}
                trackColor={{ false: COLORS.tacticalOlive, true: COLORS.neonGreen }}
                thumbColor={COLORS.white}
              />
            }
          />

          <SettingRow
            icon="lock-closed"
            label="LOCK NOW"
            value="MANUAL ENGAGEMENT"
            onPress={() => {
              if (!pinEnabled) {
                Alert.alert("NO PIN SET", "Set up a PIN first to enable lock.");
                return;
              }
              lockNow();
              router.replace("/lock");
            }}
            testID="lock-now-row"
            rightLabel="LOCK"
          />

          {/* SESSION */}
          <Text style={styles.sectionLabel}>SESSION</Text>
          {session ? (
            <TacticalCard
              borderColor={session.expiring_soon ? COLORS.redAlert : COLORS.border}
              style={{ marginBottom: 14 }}
            >
              <View style={styles.sessionRow}>
                <Ionicons
                  name={session.expiring_soon ? "warning" : "time"}
                  size={16}
                  color={session.expiring_soon ? COLORS.redAlert : COLORS.neonGreen}
                />
                <Text style={[styles.sessionLabel, session.expiring_soon && { color: COLORS.redAlert }]}>
                  {session.expiring_soon ? "SESSION EXPIRING" : "SESSION ACTIVE"}
                </Text>
              </View>
              <Text style={styles.sessionDays}>
                {session.days_remaining > 0
                  ? `${session.days_remaining} DAY${session.days_remaining !== 1 ? "S" : ""} REMAINING`
                  : `${Math.floor(session.seconds_remaining / 3600)} HR REMAINING`}
              </Text>
              {session.expiring_soon && (
                <Text style={styles.sessionWarn}>
                  RE-ENLIST SOON TO MAINTAIN OPERATOR STATUS.
                </Text>
              )}
            </TacticalCard>
          ) : null}

          {/* DANGER ZONE */}
          <Text style={[styles.sectionLabel, { color: COLORS.redAlert }]}>DANGER ZONE</Text>
          <TouchableOpacity
            testID="logout-btn"
            style={styles.logoutBtn}
            onPress={confirmLogout}
          >
            <Ionicons name="log-out-outline" size={20} color={COLORS.redAlert} />
            <Text style={styles.logoutText}>EXTRACT // LOGOUT</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>

      {/* CHANGE PIN MODAL */}
      <Modal visible={changingPin} animationType="slide">
        <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
          <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setChangingPin(false)}>
                <Ionicons name="close" size={26} color={COLORS.white} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>
                {pinEnabled ? "CHANGE PIN" : "SET PIN"}
              </Text>
              <View style={{ width: 26 }} />
            </View>
            <PinPad
              length={6}
              title={
                pinPhase === "verify" ? "VERIFY CURRENT PIN"
                : pinPhase === "new" ? "NEW PIN"
                : "CONFIRM NEW PIN"
              }
              subtitle={pinPhase === "verify" ? "ENTER YOUR CURRENT 6-DIGIT CODE" : "6 DIGITS"}
              onComplete={onPinPadComplete}
              onChange={() => setPinError(null)}
              errorMessage={pinError}
            />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

function SettingRow({
  icon, label, value, valueColor, onPress, right, rightLabel, testID,
}: {
  icon: any; label: string; value?: string; valueColor?: string;
  onPress?: () => void; right?: React.ReactNode; rightLabel?: string; testID?: string;
}) {
  const Wrapper: any = onPress ? TouchableOpacity : View;
  return (
    <Wrapper testID={testID} onPress={onPress} activeOpacity={0.8} style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={20} color={COLORS.neonGreen} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {!!value && <Text style={[styles.rowValue, valueColor && { color: valueColor }]}>{value}</Text>}
      </View>
      {right ? right : rightLabel ? (
        <Text style={styles.rowAction}>{rightLabel}</Text>
      ) : onPress ? (
        <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
      ) : null}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  backBtn: { padding: 8 },
  title: { color: COLORS.white, fontSize: 20, fontWeight: "900", letterSpacing: 3 },
  opHead: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: { width: 56, height: 56, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  opCodename: { color: COLORS.white, fontSize: 20, fontWeight: "900", letterSpacing: 2 },
  opRank: { fontSize: 11, letterSpacing: 2, fontWeight: "700", marginTop: 2 },
  opEmail: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
  sectionLabel: {
    color: COLORS.amber, fontSize: 11, letterSpacing: 3, fontWeight: "800",
    marginTop: 18, marginBottom: 8,
  },
  row: {
    flexDirection: "row", alignItems: "center", gap: 14,
    padding: 14, borderWidth: 1, borderColor: COLORS.border,
    backgroundColor: COLORS.card, marginBottom: 8,
  },
  rowIcon: { width: 36, alignItems: "center" },
  rowLabel: { color: COLORS.white, fontSize: 13, fontWeight: "800", letterSpacing: 1.5 },
  rowValue: { color: COLORS.textSecondary, fontSize: 11, fontWeight: "700", letterSpacing: 1, marginTop: 2 },
  rowAction: { color: COLORS.neonGreen, fontSize: 11, fontWeight: "900", letterSpacing: 2 },
  sessionRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sessionLabel: { color: COLORS.neonGreen, fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  sessionDays: { color: COLORS.white, fontSize: 22, fontWeight: "900", marginTop: 6, letterSpacing: 1 },
  sessionWarn: { color: COLORS.redAlert, fontSize: 11, marginTop: 6, fontWeight: "700", letterSpacing: 1 },
  logoutBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    borderWidth: 1, borderColor: COLORS.redAlert, padding: 16, marginTop: 4,
    backgroundColor: "rgba(255,59,48,0.08)",
  },
  logoutText: { color: COLORS.redAlert, fontSize: 14, fontWeight: "900", letterSpacing: 3 },
  modalHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  modalTitle: { color: COLORS.white, fontSize: 18, fontWeight: "900", letterSpacing: 3 },
});
