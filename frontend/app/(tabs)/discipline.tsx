import { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import ProgressRing from "@/src/components/ProgressRing";
import { apiFetch } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { Ionicons } from "@expo/vector-icons";

interface HabitItem { key: string; label: string; icon: string; completed: boolean; }
interface WeekDay { date: string; label: string; compliance: number; }

export default function Discipline() {
  const [items, setItems] = useState<HabitItem[]>([]);
  const [compliance, setCompliance] = useState(0);
  const [week, setWeek] = useState<WeekDay[]>([]);
  const { refreshUser } = useAuth();

  const load = useCallback(async () => {
    try {
      const [today, w] = await Promise.all([
        apiFetch("/discipline/today"),
        apiFetch("/discipline/week"),
      ]);
      setItems(today.items);
      setCompliance(today.compliance);
      setWeek(w.days);
    } catch (e) { console.warn(e); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = async (habit: HabitItem) => {
    try {
      await apiFetch("/discipline/check", {
        method: "POST",
        body: JSON.stringify({ habit_key: habit.key, completed: !habit.completed }),
      });
      await refreshUser();
      await load();
    } catch (e: any) {
      Alert.alert("ERROR", e?.message || "Failed");
    }
  };

  const missedCount = items.filter(i => !i.completed).length;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <Text style={styles.label}>HABIT CONTROL</Text>
          <Text style={styles.title}>NON-NEGOTIABLES</Text>

          {/* COMPLIANCE RING */}
          <TacticalCard style={{ marginTop: 14, alignItems: "center" }}>
            <ProgressRing
              size={140}
              strokeWidth={10}
              progress={compliance}
              color={compliance >= 70 ? COLORS.neonGreen : compliance >= 40 ? COLORS.amber : COLORS.redAlert}
            >
              <View style={{ alignItems: "center" }}>
                <Text style={styles.bigPct}>{compliance}%</Text>
                <Text style={styles.smLabel}>COMPLIANCE</Text>
              </View>
            </ProgressRing>
            {missedCount > 0 && compliance < 70 && (
              <View style={styles.alertBox}>
                <Ionicons name="warning" size={14} color={COLORS.redAlert} />
                <Text style={styles.alertText}>
                  {missedCount} NON-NEGOTIABLE{missedCount !== 1 ? "S" : ""} OUTSTANDING. STAND TO.
                </Text>
              </View>
            )}
          </TacticalCard>

          {/* WEEK */}
          {week.length > 0 && (
            <TacticalCard style={{ marginTop: 12 }}>
              <View style={styles.cardHead}>
                <Ionicons name="calendar" size={16} color={COLORS.neonGreen} />
                <Text style={styles.cardHeadText}>DISCIPLINE CHAIN — 7D</Text>
              </View>
              <View style={styles.chainRow}>
                {week.map((d, i) => (
                  <View key={i} style={styles.chainDay}>
                    <View
                      style={[
                        styles.chainCircle,
                        {
                          backgroundColor:
                            d.compliance >= 70 ? COLORS.neonGreen :
                            d.compliance >= 40 ? COLORS.amber :
                            d.compliance > 0 ? COLORS.redAlert : COLORS.tacticalOlive,
                        },
                      ]}
                    >
                      <Text style={styles.chainPct}>{d.compliance}</Text>
                    </View>
                    <Text style={styles.chainLabel}>{d.label}</Text>
                  </View>
                ))}
              </View>
            </TacticalCard>
          )}

          {/* HABITS LIST */}
          <Text style={styles.sectionTitle}>TODAY&apos;S NON-NEGOTIABLES</Text>
          {items.map((h) => (
            <TouchableOpacity
              key={h.key}
              testID={`habit-${h.key}`}
              activeOpacity={0.85}
              onPress={() => toggle(h)}
            >
              <TacticalCard
                style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 14 }}
                borderColor={h.completed ? COLORS.neonGreen : undefined}
              >
                <View style={[styles.iconBox, { borderColor: h.completed ? COLORS.neonGreen : COLORS.border }]}>
                  <Ionicons name={h.icon as any} size={22} color={h.completed ? COLORS.neonGreen : COLORS.textSecondary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.habitLabel, h.completed && { color: COLORS.neonGreen }]}>{h.label}</Text>
                  <Text style={styles.habitStatus}>{h.completed ? "EXECUTED" : "PENDING"}</Text>
                </View>
                <Ionicons
                  name={h.completed ? "checkmark-circle" : "ellipse-outline"}
                  size={28}
                  color={h.completed ? COLORS.neonGreen : COLORS.textMuted}
                />
              </TacticalCard>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: COLORS.neonGreen, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  title: { color: COLORS.white, fontSize: 32, fontWeight: "900", letterSpacing: 2, marginTop: 4 },
  bigPct: { color: COLORS.white, fontSize: 38, fontWeight: "900" },
  smLabel: { color: COLORS.textMuted, fontSize: 10, letterSpacing: 2, fontWeight: "700", marginTop: 2 },
  alertBox: {
    marginTop: 14, flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "rgba(255,59,48,0.12)", borderWidth: 1, borderColor: COLORS.redAlert,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  alertText: { color: COLORS.redAlert, fontSize: 11, fontWeight: "800", letterSpacing: 1, flex: 1 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  cardHeadText: { color: COLORS.white, fontSize: 12, letterSpacing: 2, fontWeight: "800" },
  chainRow: { flexDirection: "row", justifyContent: "space-between" },
  chainDay: { alignItems: "center", flex: 1 },
  chainCircle: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  chainPct: { color: COLORS.bg, fontSize: 11, fontWeight: "900" },
  chainLabel: { color: COLORS.textMuted, fontSize: 9, fontWeight: "800", marginTop: 4, letterSpacing: 1 },
  sectionTitle: { color: COLORS.white, fontSize: 14, letterSpacing: 3, fontWeight: "900", marginTop: 22, marginBottom: 4 },
  iconBox: { width: 44, height: 44, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  habitLabel: { color: COLORS.white, fontSize: 15, fontWeight: "800", letterSpacing: 1 },
  habitStatus: { color: COLORS.textMuted, fontSize: 10, fontWeight: "700", letterSpacing: 2, marginTop: 2 },
});
