import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/src/context/AuthContext";
import { SecurityProvider } from "@/src/context/SecurityContext";
import { View } from "react-native";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <SecurityProvider>
          <View style={{ flex: 1, backgroundColor: "#0A0A0A" }}>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: "#0A0A0A" },
                animation: "fade",
              }}
            />
          </View>
        </SecurityProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
