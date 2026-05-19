import { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, Modal, Pressable,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import ProgressRing from "@/src/components/ProgressRing";
import { apiFetch } from "@/src/api/client";
import { Ionicons } from "@expo/vector-icons";

interface Totals { calories: number; protein: number; carbs: number; fats: number; hydration_ml: number; }
interface Targets extends Totals {}
interface Meal { id: string; name: string; meal_type: string; calories: number; protein: number; carbs: number; fats: number; }

const MEAL_TYPES = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"];

export default function Fuel() {
  const [data, setData] = useState<{ totals: Totals; targets: Targets; meals: Meal[] } | null>(null);
  const [modal, setModal] = useState(false);
  const [name, setName] = useState("");
  const [mealType, setMealType] = useState("LUNCH");
  const [cal, setCal] = useState("");
  const [pro, setPro] = useState("");
  const [carb, setCarb] = useState("");
  const [fat, setFat] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await apiFetch("/nutrition/today");
      setData(d);
    } catch (e) { console.warn(e); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const logHydration = async (ml: number) => {
    try {
      await apiFetch("/nutrition/hydration", { method: "POST", body: JSON.stringify({ ml }) });
      await load();
    } catch (e: any) { Alert.alert("ERROR", e?.message || "Failed"); }
  };

  const submitMeal = async () => {
    if (!name || !cal) return;
    try {
      await apiFetch("/nutrition/meal", {
        method: "POST",
        body: JSON.stringify({
          name, meal_type: mealType.toLowerCase(),
          calories: parseInt(cal, 10),
          protein: parseFloat(pro) || 0,
          carbs: parseFloat(carb) || 0,
          fats: parseFloat(fat) || 0,
        }),
      });
      setName(""); setCal(""); setPro(""); setCarb(""); setFat("");
      setModal(false);
      await load();
    } catch (e: any) { Alert.alert("ERROR", e?.message || "Failed"); }
  };

  const t = data?.totals;
  const g = data?.targets;
  const calPct = t && g ? Math.min(100, (t.calories / g.calories) * 100) : 0;
  const fuelEff = t && g ? Math.min(100, Math.round((t.protein / g.protein) * 100)) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
          <Text style={styles.label}>NUTRITION INTEL</Text>
          <Text style={styles.title}>FUEL STATUS</Text>

          {t && g && (
            <TacticalCard style={{ marginTop: 14, alignItems: "center" }}>
              <ProgressRing size={160} strokeWidth={10} progress={calPct} color={COLORS.amber}>
                <View style={{ alignItems: "center" }}>
                  <Text style={styles.bigVal}>{t.calories}</Text>
                  <Text style={styles.smLabel}>/ {g.calories} KCAL</Text>
                </View>
              </ProgressRing>
              <View style={styles.macroRow}>
                <Macro label="PROTEIN" cur={t.protein} target={g.protein} unit="G" color={COLORS.redAlert} />
                <Macro label="CARBS" cur={t.carbs} target={g.carbs} unit="G" color={COLORS.amber} />
                <Macro label="FATS" cur={t.fats} target={g.fats} unit="G" color={COLORS.neonGreen} />
              </View>
              <View style={styles.fuelMeter}>
                <Text style={styles.fuelMeterLabel}>COMBAT FUEL EFFICIENCY</Text>
                <View style={styles.fuelTrack}>
                  <View style={[styles.fuelFill, { width: `${fuelEff}%`, backgroundColor: fuelEff >= 70 ? COLORS.neonGreen : COLORS.amber }]} />
                </View>
                <Text style={styles.fuelPct}>{fuelEff}%</Text>
              </View>
            </TacticalCard>
          )}

          {/* HYDRATION */}
          {t && g && (
            <TacticalCard style={{ marginTop: 12 }}>
              <View style={styles.cardHead}>
                <Ionicons name="water" size={16} color={COLORS.neonGreen} />
                <Text style={styles.cardHeadText}>HYDRATION</Text>
                <Text style={[styles.cardHeadText, { color: COLORS.amber, marginLeft: "auto" }]}>
                  {t.hydration_ml} / {g.hydration_ml} ML
                </Text>
              </View>
              <View style={styles.fuelTrack}>
                <View
                  style={[
                    styles.fuelFill,
                    { width: `${Math.min(100, (t.hydration_ml / g.hydration_ml) * 100)}%`, backgroundColor: COLORS.neonGreen },
                  ]}
                />
              </View>
              <View style={styles.hydrationRow}>
                {[250, 500, 750].map((ml) => (
                  <TouchableOpacity key={ml} testID={`hydrate-${ml}`} onPress={() => logHydration(ml)} style={styles.hydrateBtn}>
                    <Ionicons name="add" size={14} color={COLORS.neonGreen} />
                    <Text style={styles.hydrateText}>{ml}ML</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </TacticalCard>
          )}

          {/* MEALS */}
          <View style={styles.mealsHeader}>
            <Text style={styles.sectionTitle}>RATIONS LOGGED</Text>
            <TouchableOpacity testID="add-meal-btn" style={styles.addBtn} onPress={() => setModal(true)}>
              <Ionicons name="add" size={16} color={COLORS.bg} />
              <Text style={styles.addBtnText}>LOG RATION</Text>
            </TouchableOpacity>
          </View>

          {(data?.meals || []).length === 0 && (
            <Text style={styles.emptyText}>NO RATIONS LOGGED. INTAKE STATUS: ZERO.</Text>
          )}

          {data?.meals.map((m) => (
            <TacticalCard key={m.id} style={{ marginTop: 10 }}>
              <View style={styles.mealHead}>
                <Text style={styles.mealType}>{m.meal_type.toUpperCase()}</Text>
                <Text style={styles.mealCal}>{m.calories} KCAL</Text>
              </View>
              <Text style={styles.mealName}>{m.name}</Text>
              <Text style={styles.mealMacros}>
                P {m.protein}G  •  C {m.carbs}G  •  F {m.fats}G
              </Text>
            </TacticalCard>
          ))}
        </ScrollView>

        {/* ADD MEAL MODAL */}
        <Modal visible={modal} animationType="slide" transparent>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalWrap}>
            <Pressable style={styles.modalBackdrop} onPress={() => setModal(false)} />
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>LOG RATION</Text>
                <TouchableOpacity onPress={() => setModal(false)}>
                  <Ionicons name="close" size={24} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>
              <Text style={styles.fieldLabel}>RATION NAME</Text>
              <TextInput
                testID="meal-name-input"
                style={styles.input}
                value={name} onChangeText={setName}
                placeholder="OPS RATION 03 - CHICKEN/RICE"
                placeholderTextColor={COLORS.textMuted}
              />
              <Text style={styles.fieldLabel}>MEAL TYPE</Text>
              <View style={styles.chipRow}>
                {MEAL_TYPES.map((mt) => (
                  <TouchableOpacity key={mt} onPress={() => setMealType(mt)} style={[styles.chip, mealType === mt && styles.chipActive]}>
                    <Text style={[styles.chipText, mealType === mt && styles.chipTextActive]}>{mt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.macroInputs}>
                <NumInput label="KCAL" value={cal} onChange={setCal} testID="cal-input" />
                <NumInput label="PROTEIN" value={pro} onChange={setPro} testID="protein-input" />
                <NumInput label="CARBS" value={carb} onChange={setCarb} testID="carbs-input" />
                <NumInput label="FATS" value={fat} onChange={setFat} testID="fats-input" />
              </View>
              <TouchableOpacity testID="submit-meal-btn" style={styles.submitBtn} onPress={submitMeal}>
                <Text style={styles.submitText}>CONFIRM RATION</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </View>
  );
}

function Macro({ label, cur, target, unit, color }: { label: string; cur: number; target: number; unit: string; color: string }) {
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <View style={{ width: "70%", height: 3, backgroundColor: COLORS.tacticalOlive, marginBottom: 6 }}>
        <View style={{ height: 3, backgroundColor: color, width: `${Math.min(100, (cur / target) * 100)}%` }} />
      </View>
      <Text style={styles.macroVal}>{cur}{unit}</Text>
      <Text style={styles.smLabel}>{label}</Text>
      <Text style={[styles.smLabel, { fontSize: 9 }]}>/ {target}{unit}</Text>
    </View>
  );
}

function NumInput({ label, value, onChange, testID }: any) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        testID={testID}
        style={styles.input}
        value={value} onChangeText={onChange}
        keyboardType="decimal-pad"
        placeholderTextColor={COLORS.textMuted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: COLORS.neonGreen, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  title: { color: COLORS.white, fontSize: 36, fontWeight: "900", letterSpacing: 3, marginTop: 4 },
  bigVal: { color: COLORS.white, fontSize: 36, fontWeight: "900", letterSpacing: 1 },
  smLabel: { color: COLORS.textMuted, fontSize: 10, letterSpacing: 2, fontWeight: "700", marginTop: 2 },
  macroRow: { flexDirection: "row", marginTop: 18, width: "100%" },
  macroVal: { color: COLORS.white, fontSize: 16, fontWeight: "900" },
  fuelMeter: { width: "100%", marginTop: 18 },
  fuelMeterLabel: { color: COLORS.neonGreen, fontSize: 10, letterSpacing: 2, fontWeight: "700", marginBottom: 6 },
  fuelTrack: { height: 8, backgroundColor: COLORS.tacticalOlive, width: "100%" },
  fuelFill: { height: 8 },
  fuelPct: { color: COLORS.white, fontSize: 14, fontWeight: "900", marginTop: 4, textAlign: "right" },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  cardHeadText: { color: COLORS.white, fontSize: 12, letterSpacing: 2, fontWeight: "800" },
  hydrationRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  hydrateBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingVertical: 10, borderWidth: 1, borderColor: COLORS.border, gap: 4,
  },
  hydrateText: { color: COLORS.neonGreen, fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  mealsHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 22 },
  sectionTitle: { color: COLORS.white, fontSize: 14, letterSpacing: 3, fontWeight: "900" },
  addBtn: {
    flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: COLORS.neonGreen,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  addBtnText: { color: COLORS.bg, fontSize: 12, fontWeight: "900", letterSpacing: 2 },
  emptyText: { color: COLORS.textMuted, marginTop: 14, letterSpacing: 1, fontSize: 12 },
  mealHead: { flexDirection: "row", justifyContent: "space-between" },
  mealType: { color: COLORS.amber, fontSize: 10, letterSpacing: 2, fontWeight: "800" },
  mealCal: { color: COLORS.neonGreen, fontSize: 13, fontWeight: "900" },
  mealName: { color: COLORS.white, fontSize: 16, fontWeight: "800", marginTop: 4 },
  mealMacros: { color: COLORS.textSecondary, fontSize: 11, marginTop: 4, letterSpacing: 1 },
  modalWrap: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.85)" },
  modalCard: { backgroundColor: COLORS.card, borderTopWidth: 2, borderColor: COLORS.neonGreen, padding: 20, paddingBottom: 36 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  modalTitle: { color: COLORS.white, fontSize: 20, fontWeight: "900", letterSpacing: 3 },
  fieldLabel: { color: COLORS.neonGreen, fontSize: 10, letterSpacing: 2, fontWeight: "700", marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: COLORS.border, color: COLORS.white, padding: 12, fontSize: 16, fontWeight: "700" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 8 },
  chipActive: { borderColor: COLORS.neonGreen, backgroundColor: COLORS.tacticalOlive },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  chipTextActive: { color: COLORS.white },
  macroInputs: { flexDirection: "row", gap: 8, marginTop: 4 },
  submitBtn: { marginTop: 18, backgroundColor: COLORS.neonGreen, padding: 16, alignItems: "center" },
  submitText: { color: COLORS.bg, fontWeight: "900", fontSize: 14, letterSpacing: 3 },
});
