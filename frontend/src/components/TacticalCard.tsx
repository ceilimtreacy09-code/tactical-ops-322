import React from "react";
import { View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { COLORS } from "../theme/colors";

interface Props {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: "default" | "alert" | "elevated";
  borderColor?: string;
}

/** Sharp angular tactical card with corner notches */
export default function TacticalCard({ children, style, variant = "default", borderColor }: Props) {
  const bColor = borderColor || (variant === "alert" ? COLORS.redAlert : COLORS.border);
  const bg = variant === "elevated" ? COLORS.cardElev : COLORS.card;
  return (
    <View style={[styles.wrap, { borderColor: bColor, backgroundColor: bg }, style]}>
      {/* Corner notches - top */}
      <View style={[styles.notchTL, { borderColor: bColor }]} />
      <View style={[styles.notchTR, { borderColor: bColor }]} />
      <View style={[styles.notchBL, { borderColor: bColor }]} />
      <View style={[styles.notchBR, { borderColor: bColor }]} />
      {children}
    </View>
  );
}

const NOTCH = 10;
const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1,
    padding: 16,
    position: "relative",
  },
  notchTL: {
    position: "absolute",
    top: -1,
    left: -1,
    width: NOTCH,
    height: NOTCH,
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  notchTR: {
    position: "absolute",
    top: -1,
    right: -1,
    width: NOTCH,
    height: NOTCH,
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  notchBL: {
    position: "absolute",
    bottom: -1,
    left: -1,
    width: NOTCH,
    height: NOTCH,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  notchBR: {
    position: "absolute",
    bottom: -1,
    right: -1,
    width: NOTCH,
    height: NOTCH,
    borderBottomWidth: 2,
    borderRightWidth: 2,
  },
});
