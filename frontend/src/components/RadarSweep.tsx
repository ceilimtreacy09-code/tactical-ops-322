import React, { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop, Path, Line, G } from "react-native-svg";
import { COLORS } from "../theme/colors";

const AnimatedG = Animated.createAnimatedComponent(G);

interface Props {
  size?: number;
  color?: string;
  value?: number; // 0-100
}

export default function RadarSweep({ size = 220, color = COLORS.neonGreen, value = 75 }: Props) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 4000, easing: Easing.linear }),
      -1,
      false
    );
  }, [rotation]);

  const animatedProps = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 8;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="grad" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={color} stopOpacity="0.15" />
            <Stop offset="100%" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={cx} cy={cy} r={r} fill="url(#grad)" stroke={color} strokeOpacity={0.4} strokeWidth={1} />
        <Circle cx={cx} cy={cy} r={r * 0.66} stroke={color} strokeOpacity={0.25} strokeWidth={1} fill="none" />
        <Circle cx={cx} cy={cy} r={r * 0.33} stroke={color} strokeOpacity={0.25} strokeWidth={1} fill="none" />
        <Line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke={color} strokeOpacity={0.2} strokeWidth={1} />
        <Line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={color} strokeOpacity={0.2} strokeWidth={1} />
      </Svg>
      <Animated.View style={[styles.sweep, animatedProps]}>
        <Svg width={size} height={size}>
          <Path
            d={`M ${cx} ${cy} L ${cx + r} ${cy} A ${r} ${r} 0 0 0 ${cx + r * Math.cos(-Math.PI / 4)} ${cy + r * Math.sin(-Math.PI / 4)} Z`}
            fill={color}
            fillOpacity={0.25}
          />
          <Line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke={color} strokeWidth={2} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  sweep: {
    position: "absolute",
    top: 0,
    left: 0,
  },
});
