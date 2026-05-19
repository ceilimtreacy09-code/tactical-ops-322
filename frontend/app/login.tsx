import { View, Text, StyleSheet, TouchableOpacity, ImageBackground } from "react-native";
import { useAuth } from "@/src/context/AuthContext";
import { COLORS } from "@/src/theme/colors";
import { SafeAreaView } from "react-native-safe-area-context";
import TacticalCard from "@/src/components/TacticalCard";
import { Ionicons } from "@expo/vector-icons";

export default function Login() {
  const { signInWithGoogle } = useAuth();

  return (
    <ImageBackground
      source={{ uri: "https://images.pexels.com/photos/7900593/pexels-photo-7900593.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940" }}
      style={styles.bg}
      resizeMode="cover"
    >
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.top}>
          <View style={styles.statusDotRow}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>SECURE CHANNEL // ESTABLISHED</Text>
          </View>
          <Text style={styles.brand}>IRON CORPS</Text>
          <Text style={styles.tag}>DISCIPLINE BEFORE MOTIVATION</Text>
        </View>

        <View style={styles.bottom}>
          <TacticalCard style={{ marginBottom: 16 }}>
            <Text style={styles.label}>OPERATOR REGISTRATION</Text>
            <Text style={styles.body}>
              Enlist via secure channel. Your codename, doctrine, and command authority will be assigned during induction.
            </Text>
          </TacticalCard>

          <TouchableOpacity
            testID="enlist-google-btn"
            style={styles.enlistBtn}
            onPress={signInWithGoogle}
            activeOpacity={0.85}
          >
            <Ionicons name="shield-checkmark" size={20} color={COLORS.bg} />
            <Text style={styles.enlistText}>ENLIST WITH GOOGLE</Text>
          </TouchableOpacity>

          <Text style={styles.footer}>BY ENLISTING, YOU ACCEPT THE OPERATOR CODE OF CONDUCT.</Text>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10,10,10,0.78)",
  },
  safe: { flex: 1, padding: 24, justifyContent: "space-between" },
  top: { marginTop: 40 },
  statusDotRow: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  statusDot: {
    width: 8, height: 8, backgroundColor: COLORS.neonGreen, marginRight: 8,
  },
  statusText: {
    color: COLORS.neonGreen, fontSize: 11, letterSpacing: 2, fontWeight: "600",
  },
  brand: { color: COLORS.white, fontSize: 56, fontWeight: "900", letterSpacing: 6 },
  tag: { color: COLORS.neonGreen, fontSize: 13, letterSpacing: 3, marginTop: 6, fontWeight: "600" },
  bottom: {},
  label: { color: COLORS.neonGreen, fontSize: 12, letterSpacing: 2, fontWeight: "700", marginBottom: 10 },
  body: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  enlistBtn: {
    backgroundColor: COLORS.neonGreen,
    paddingVertical: 18,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10,
  },
  enlistText: {
    color: COLORS.bg, fontSize: 16, letterSpacing: 3, fontWeight: "900",
  },
  footer: {
    textAlign: "center",
    color: COLORS.textMuted,
    fontSize: 10,
    letterSpacing: 2,
    marginTop: 20,
  },
});
