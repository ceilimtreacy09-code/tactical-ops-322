import { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { COLORS, DOCTRINE_COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import RadarSweep from "@/src/components/RadarSweep";
import ProgressRing from "@/src/components/ProgressRing";
import { useAuth } from "@/src/context/AuthContext";
import { apiFetch } from "@/src/api/client";
import { Ionicons } from "@expo/vector-icons";

interface Mission {
  primary: string; secondary: string; bonus: string; consequence: string;
  completed_primary: boolean; completed_secondary: boolean; completed_bonus: boolean;
}
interface Analytics {
  rank: string; xp: number; rank_progress: number; next_rank_at: number;
  weekly_workouts: number; weekly_compliance: number[]; avg_compliance: number;
  discipline_score: number; readiness: number; streak: number; promotion_eligible: boolean;
}

export default function Command() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [mission, setMission] = useState<Mission | null>(null);
  const [quote, setQuote] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [a, m, q] = await Promise.all([
        apiFetch("/analytics/summary"),
        apiFetch("/missions/today"),
        apiFetch("/quote/today"),
      ]);
      setAnalytics(a);
      setMission(m);
      setQuote(q.quote);
    } catch (e) {
      console.warn(e);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshUser();
    await load();
    setRefreshing(false);
  };

  const completeSlot = async (slot: "primary" | "secondary" | "bonus") => {
    try {
      const r = await apiFetch(`/missions/complete/${slot}`, { method: "POST" });
      await refreshUser();
      await load();
      if (r.promoted) {
        Alert.alert("PROMOTION", `RANK ADVANCED → ${r.new_rank}`);
      }
    } catch (e: any) {
      Alert.alert("ERROR", e?.message || "Failed");
    }
  };

  const accent = user?.doctrine ? DOCTRINE_COLORS[user.doctrine] || COLORS.neonGreen : COLORS.neonGreen;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.neonGreen} />}
        >
          {/* HEADER */}
          <View style={styles.header}>
            <View>
              <Text style={styles.opLabel}>OPERATOR // {user?.codename || user?.name}</Text>
              <Text style={styles.rank}>{user?.rank || "PRIVATE"}</Text>
              <Text style={[styles.doctrine, { color: accent }]}>
                DOCTRINE: {user?.doctrine || "—"}
              </Text>
            </View>
            <TouchableOpacity onPress={() => router.push("/settings")} testID="open-settings-btn" style={styles.logoutBtn}>
              <Ionicons name="settings-outline" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* RADAR + READINESS */}
          <TacticalCard style={{ marginTop: 14, alignItems: "center", paddingVertical: 22 }}>
            <Text style={styles.sectionLabel}>COMBAT READINESS</Text>
            <View style={{ marginTop: 14, position: "relative" }}>
              <RadarSweep size={220} color={accent} value={analytics?.readiness || 0} />
              <View style={styles.radarCenter} pointerEvents="none">
                <Text style={[styles.bigPct, { color: accent }]}>{analytics?.readiness || user?.readiness || 0}%</Text>
                <Text style={styles.smLabel}>READINESS</Text>
              </View>
            </View>
            <View style={styles.statRow}>
              <Stat label="DISCIPLINE" value={`${analytics?.discipline_score ?? user?.discipline_score ?? 0}`} />
              <Stat label="STREAK" value={`${analytics?.streak ?? user?.streak ?? 0}D`} />
              <Stat label="WEEKLY OPS" value={`${analytics?.weekly_workouts ?? 0}`} />
            </View>
          </TacticalCard>

          {/* RANK PROGRESS */}
          <TacticalCard style={{ marginTop: 12, flexDirection: "row", alignItems: "center", gap: 16 }}>
            <ProgressRing size={84} strokeWidth={6} progress={analytics?.rank_progress || 0} color={accent}>
              <Text style={[styles.ringTxt, { color: accent }]}>{analytics?.rank_progress || 0}%</Text>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <Text style={styles.smLabel}>XP / NEXT PROMOTION</Text>
              <Text style={styles.xpVal}>{analytics?.xp ?? 0} / {analytics?.next_rank_at ?? 500}</Text>
              {analytics?.promotion_eligible && (
                <View style={styles.promotionBadge}>
                  <Ionicons name="star" size={12} color={COLORS.amber} />
                  <Text style={styles.promotionTxt}>PROMOTION ELIGIBLE</Text>
                </View>
              )}
            </View>
          </TacticalCard>

          {/* TODAY'S ORDERS / MISSION */}
          {mission && (
            <TacticalCard style={{ marginTop: 12 }}>
              <View style={styles.cardHead}>
                <Ionicons name="map" size={16} color={COLORS.redAlert} />
                <Text style={styles.cardHeadText}>TODAY&apos;S ORDERS</Text>
              </View>
              <MissionRow
                tier="PRIMARY OBJECTIVE"
                text={mission.primary}
                done={mission.completed_primary}
                onComplete={() => completeSlot("primary")}
                color={COLORS.redAlert}
                testID="primary-mission"
              />
              <MissionRow
                tier="SECONDARY"
                text={mission.secondary}
                done={mission.completed_secondary}
                onComplete={() => completeSlot("secondary")}
                color={COLORS.amber}
                testID="secondary-mission"
              />
              <MissionRow
                tier="BONUS CHALLENGE"
                text={mission.bonus}
                done={mission.completed_bonus}
                onComplete={() => completeSlot("bonus")}
                color={COLORS.neonGreen}
                testID="bonus-mission"
              />
              <View style={styles.consequence}>
                <Ionicons name="warning" size={14} color={COLORS.redAlert} />
                <Text style={styles.consequenceText}>FAILURE CONSEQUENCE: {mission.consequence}</Text>
              </View>
            </TacticalCard>
          )}

          {/* WEEK GRAPH */}
          {analytics?.weekly_compliance && (
            <TacticalCard style={{ marginTop: 12 }}>
              <View style={styles.cardHead}>
                <Ionicons name="stats-chart" size={16} color={COLORS.neonGreen} />
                <Text style={styles.cardHeadText}>7-DAY COMBAT READINESS</Text>
              </View>
              <View style={styles.barRow}>
                {analytics.weekly_compliance.map((v, i) => (
                  <View key={i} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { height: `${Math.max(4, v)}%`, backgroundColor: v >= 70 ? accent : v >= 40 ? COLORS.amber : COLORS.redAlert },
                        ]}
                      />
                    </View>
                    <Text style={styles.barLabel}>{["M", "T", "W", "T", "F", "S", "S"][i]}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.weekAvg}>AVG COMPLIANCE: {analytics.avg_compliance}%</Text>
            </TacticalCard>
          )}

          {/* QUOTE */}
          {quote ? (
            <TacticalCard style={{ marginTop: 12, borderColor: COLORS.amber }} borderColor={COLORS.amber}>
              <Text style={[styles.smLabel, { color: COLORS.amber }]}>TACTICAL QUOTE</Text>
              <Text style={styles.quote}>&ldquo;{quote}&rdquo;</Text>
            </TacticalCard>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ alignItems: "center" }}>
      <Text style={styles.statVal}>{value}</Text>
      <Text style={styles.smLabel}>{label}</Text>
    </View>
  );
}

function MissionRow({
  tier, text, done, onComplete, color, testID,
}: { tier: string; text: string; done: boolean; onComplete: () => void; color: string; testID: string }) {
  return (
    <TouchableOpacity
      testID={testID}
      onPress={done ? undefined : onComplete}
      disabled={done}
      style={[styles.missionRow, done && styles.missionRowDone]}
      activeOpacity={0.8}
    >
      <View style={[styles.missionDot, { backgroundColor: color, opacity: done ? 0.3 : 1 }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.missionTier, { color }]}>{tier}</Text>
        <Text style={[styles.missionText, done && styles.missionTextDone]}>{text}</Text>
      </View>
      <Ionicons
        name={done ? "checkmark-circle" : "ellipse-outline"}
        size={22}
        color={done ? COLORS.neonGreen : COLORS.textMuted}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  opLabel: { color: COLORS.neonGreen, fontSize: 10, letterSpacing: 2, fontWeight: "700" },
  rank: { color: COLORS.white, fontSize: 36, fontWeight: "900", letterSpacing: 3, lineHeight: 38, marginTop: 4 },
  doctrine: { fontSize: 11, letterSpacing: 2, fontWeight: "700", marginTop: 4 },
  logoutBtn: { padding: 8, borderWidth: 1, borderColor: COLORS.border },
  sectionLabel: { color: COLORS.amber, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  radarCenter: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, alignItems: "center", justifyContent: "center" },
  bigPct: { fontSize: 44, fontWeight: "900", letterSpacing: 1 },
  smLabel: { color: COLORS.textMuted, fontSize: 10, letterSpacing: 2, fontWeight: "700", marginTop: 2 },
  statRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 18, width: "100%" },
  statVal: { color: COLORS.white, fontSize: 22, fontWeight: "900" },
  ringTxt: { fontSize: 18, fontWeight: "900" },
  xpVal: { color: COLORS.white, fontSize: 20, fontWeight: "800", marginTop: 2 },
  promotionBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    marginTop: 6, alignSelf: "flex-start",
    borderWidth: 1, borderColor: COLORS.amber, paddingHorizontal: 6, paddingVertical: 3,
  },
  promotionTxt: { color: COLORS.amber, fontSize: 9, letterSpacing: 2, fontWeight: "800" },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  cardHeadText: { color: COLORS.white, fontSize: 13, letterSpacing: 2, fontWeight: "800" },
  missionRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 12, borderTopWidth: 1, borderTopColor: COLORS.borderSoft,
  },
  missionRowDone: { opacity: 0.5 },
  missionDot: { width: 8, height: 8 },
  missionTier: { fontSize: 9, letterSpacing: 2, fontWeight: "800", marginBottom: 2 },
  missionText: { color: COLORS.white, fontSize: 15, fontWeight: "700", letterSpacing: 0.5 },
  missionTextDone: { textDecorationLine: "line-through", color: COLORS.textMuted },
  consequence: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.borderSoft,
  },
  consequenceText: { color: COLORS.redAlert, fontSize: 11, fontWeight: "700", letterSpacing: 1, flex: 1 },
  barRow: { flexDirection: "row", justifyContent: "space-between", height: 100, marginTop: 10 },
  barCol: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  barTrack: { width: 18, height: 80, backgroundColor: COLORS.tacticalOlive, justifyContent: "flex-end" },
  barFill: { width: "100%" },
  barLabel: { color: COLORS.textMuted, fontSize: 9, fontWeight: "800", marginTop: 4, letterSpacing: 1 },
  weekAvg: { color: COLORS.neonGreen, fontSize: 11, letterSpacing: 2, fontWeight: "700", marginTop: 10, textAlign: "right" },
  quote: { color: COLORS.white, fontSize: 16, fontStyle: "italic", marginTop: 8, lineHeight: 22, fontWeight: "600" },
});
