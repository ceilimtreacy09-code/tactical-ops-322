import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ImageBackground } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import { apiFetch } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { Ionicons } from "@expo/vector-icons";

interface Workout {
  id: string; name: string; category: string; duration_min: number; xp: number;
  exercises: any[];
}

export default function Training() {
  const [catalog, setCatalog] = useState<Workout[]>([]);
  const [logging, setLogging] = useState<string | null>(null);
  const { refreshUser } = useAuth();

  useEffect(() => {
    apiFetch("/workouts/catalog").then(setCatalog).catch(console.warn);
  }, []);

  const completeWorkout = async (w: Workout) => {
    setLogging(w.id);
    try {
      const r = await apiFetch("/workouts/log", {
        method: "POST",
        body: JSON.stringify({
          workout_name: w.name,
          category: w.category,
          duration_min: w.duration_min,
          exercises: w.exercises,
          calories_burned: Math.round(w.duration_min * 8),
        }),
      });
      await refreshUser();
      if (r.promoted) {
        Alert.alert("MISSION COMPLETE", `+${r.xp_earned} XP\nRANK ADVANCED → ${r.new_rank}`);
      } else {
        Alert.alert("MISSION COMPLETE", `+${r.xp_earned} XP\nFAILURE WAS NOT AUTHORIZED.`);
      }
    } catch (e: any) {
      Alert.alert("ERROR", e?.message || "Failed");
    } finally {
      setLogging(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ImageBackground
          source={{ uri: "https://images.unsplash.com/photo-1766497278321-dff63e463f72?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NzN8MHwxfHNlYXJjaHwyfHxtaWxpdGFyeSUyMHdvcmtvdXQlMjBkYXJrfGVufDB8fHx8MTc3OTIxOTYwOHww&ixlib=rb-4.1.0&q=85" }}
          style={styles.headerBg}
          imageStyle={{ opacity: 0.35 }}
        >
          <View style={styles.headerOverlay}>
            <Text style={styles.label}>PT TRAINING PROTOCOL</Text>
            <Text style={styles.title}>TRAINING DECK</Text>
            <Text style={styles.subtitle}>FAILURE IS NOT AUTHORIZED.</Text>
          </View>
        </ImageBackground>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {catalog.map((w) => (
            <TouchableOpacity
              key={w.id}
              testID={`workout-${w.id}`}
              activeOpacity={0.85}
              onPress={() => completeWorkout(w)}
              disabled={logging === w.id}
            >
              <TacticalCard style={{ marginBottom: 12 }}>
                <View style={styles.cardHead}>
                  <View style={styles.catBadge}>
                    <Text style={styles.catText}>{w.category.toUpperCase()}</Text>
                  </View>
                  <Text style={styles.xpText}>+{w.xp} XP</Text>
                </View>
                <Text style={styles.workoutName}>{w.name}</Text>
                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons name="time-outline" size={14} color={COLORS.neonGreen} />
                    <Text style={styles.metaText}>{w.duration_min} MIN</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="flame-outline" size={14} color={COLORS.amber} />
                    <Text style={styles.metaText}>{Math.round(w.duration_min * 8)} KCAL</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="layers-outline" size={14} color={COLORS.textSecondary} />
                    <Text style={styles.metaText}>{w.exercises.length} DRILLS</Text>
                  </View>
                </View>
                <View style={styles.exerciseList}>
                  {w.exercises.map((ex, i) => (
                    <Text key={i} style={styles.exerciseLine}>
                      ▸ {ex.name}
                      {ex.sets ? ` — ${ex.sets}×${ex.reps || `${ex.duration_sec}S`}` : ""}
                      {ex.duration_min ? ` — ${ex.duration_min}min` : ""}
                    </Text>
                  ))}
                </View>
                <TouchableOpacity
                  testID={`complete-${w.id}`}
                  onPress={() => completeWorkout(w)}
                  disabled={logging === w.id}
                  style={styles.executeBtn}
                >
                  <Text style={styles.executeText}>
                    {logging === w.id ? "LOGGING..." : "EXECUTE MISSION"}
                  </Text>
                  <Ionicons name="play-forward" size={14} color={COLORS.bg} />
                </TouchableOpacity>
              </TacticalCard>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  headerBg: { paddingHorizontal: 16, paddingTop: 8 },
  headerOverlay: { paddingBottom: 14 },
  label: { color: COLORS.neonGreen, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  title: { color: COLORS.white, fontSize: 36, fontWeight: "900", letterSpacing: 3, marginTop: 4 },
  subtitle: { color: COLORS.redAlert, fontSize: 11, letterSpacing: 2, fontWeight: "700", marginTop: 4 },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  catBadge: { borderWidth: 1, borderColor: COLORS.tacticalOlive, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: COLORS.cardElev },
  catText: { color: COLORS.neonGreen, fontSize: 10, letterSpacing: 2, fontWeight: "800" },
  xpText: { color: COLORS.amber, fontSize: 14, fontWeight: "900", letterSpacing: 1 },
  workoutName: { color: COLORS.white, fontSize: 22, fontWeight: "900", letterSpacing: 1.5, marginTop: 4 },
  metaRow: { flexDirection: "row", gap: 14, marginTop: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  exerciseList: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.borderSoft, gap: 4 },
  exerciseLine: { color: COLORS.textSecondary, fontSize: 12, letterSpacing: 0.5 },
  executeBtn: {
    marginTop: 14, backgroundColor: COLORS.neonGreen, padding: 14,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  executeText: { color: COLORS.bg, fontWeight: "900", fontSize: 14, letterSpacing: 3 },
});
