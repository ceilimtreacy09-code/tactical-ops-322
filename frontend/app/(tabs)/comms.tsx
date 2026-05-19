import { useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/src/theme/colors";
import TacticalCard from "@/src/components/TacticalCard";
import { apiFetch } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { Ionicons } from "@expo/vector-icons";

interface Msg { id?: string; role: "user" | "commander"; text: string; }

const COMMANDER_LABELS: Record<string, string> = {
  IRON_GENERAL: "IRON GENERAL",
  STRATEGIST: "THE STRATEGIST",
  VETERAN: "THE VETERAN",
  TITAN_CMDR: "TITAN",
  SHADOW: "SHADOW",
};

export default function Comms() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    apiFetch("/commander/history")
      .then((m) => {
        setMessages(m);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 200);
      })
      .catch(console.warn);
  }, []);

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setMessages((prev) => [...prev, { role: "user", text: t }]);
    setText("");
    setSending(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    try {
      const r = await apiFetch("/commander/chat", {
        method: "POST",
        body: JSON.stringify({ message: t }),
      });
      setMessages((prev) => [...prev, { role: "commander", text: r.reply }]);
    } catch (e: any) {
      setMessages((prev) => [...prev, { role: "commander", text: "[CHANNEL DOWN] " + (e?.message || "comms failure") }]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const commanderName = user?.commander ? COMMANDER_LABELS[user.commander] || "COMMANDER" : "COMMANDER";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}
    >
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <View style={styles.header}>
          <View style={styles.statusDot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>SECURE COMMS // ENCRYPTED</Text>
            <Text style={styles.title}>{commanderName}</Text>
          </View>
          <Ionicons name="radio" size={22} color={COLORS.neonGreen} />
        </View>

        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 && (
            <TacticalCard>
              <Text style={styles.empty}>
                CHANNEL OPEN. SUBMIT REPORT, REQUEST BRIEFING, OR DEMAND DEBRIEF.
              </Text>
            </TacticalCard>
          )}
          {messages.map((m, i) => (
            <View
              key={i}
              style={[
                styles.bubble,
                m.role === "user" ? styles.userBubble : styles.cmdrBubble,
              ]}
            >
              <Text style={[styles.bubbleLabel, { color: m.role === "user" ? COLORS.amber : COLORS.neonGreen }]}>
                {m.role === "user" ? "OPERATOR" : commanderName}
              </Text>
              <Text style={styles.bubbleText}>{m.text}</Text>
            </View>
          ))}
          {sending && (
            <View style={styles.typing}>
              <ActivityIndicator size="small" color={COLORS.neonGreen} />
              <Text style={styles.typingText}>COMMANDER COMPOSING...</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            testID="comms-input"
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="SUBMIT TRANSMISSION..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            testID="comms-send-btn"
            style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.4 }]}
            disabled={!text.trim() || sending}
            onPress={send}
          >
            <Ionicons name="send" size={18} color={COLORS.bg} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  statusDot: { width: 10, height: 10, backgroundColor: COLORS.neonGreen },
  label: { color: COLORS.neonGreen, fontSize: 10, letterSpacing: 2, fontWeight: "700" },
  title: { color: COLORS.white, fontSize: 20, fontWeight: "900", letterSpacing: 2, marginTop: 2 },
  empty: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  bubble: { padding: 12, borderWidth: 1, maxWidth: "92%" },
  userBubble: {
    backgroundColor: COLORS.cardElev, borderColor: COLORS.amber, alignSelf: "flex-end",
  },
  cmdrBubble: {
    backgroundColor: COLORS.card, borderColor: COLORS.neonGreen, alignSelf: "flex-start",
  },
  bubbleLabel: { fontSize: 9, letterSpacing: 2, fontWeight: "800", marginBottom: 4 },
  bubbleText: { color: COLORS.white, fontSize: 14, lineHeight: 20, fontWeight: "500" },
  typing: { flexDirection: "row", alignItems: "center", gap: 8, padding: 8 },
  typingText: { color: COLORS.neonGreen, fontSize: 10, letterSpacing: 2, fontWeight: "700" },
  inputBar: {
    flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 12,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  input: {
    flex: 1, borderWidth: 1, borderColor: COLORS.border, color: COLORS.white,
    padding: 12, fontSize: 14, fontWeight: "600", maxHeight: 100,
  },
  sendBtn: { backgroundColor: COLORS.neonGreen, padding: 14, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
});
