import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { AppState, AppStateStatus, Platform } from "react-native";
import * as Crypto from "expo-crypto";
import * as LocalAuth from "expo-local-authentication";
import { storage } from "@/src/utils/storage";

const PIN_HASH_KEY = "ironcorps_pin_hash";
const BIOMETRIC_KEY = "ironcorps_biometric_enabled";
const LAST_BG_KEY = "ironcorps_last_bg";
const AUTO_LOCK_MS = 5 * 60 * 1000; // 5 minutes

interface SecurityCtx {
  pinEnabled: boolean;
  biometricEnabled: boolean;
  biometricAvailable: boolean;
  locked: boolean;
  initializing: boolean;
  setPin: (pin: string) => Promise<void>;
  verifyPin: (pin: string) => Promise<boolean>;
  toggleBiometric: (enabled: boolean) => Promise<boolean>;
  tryBiometricUnlock: () => Promise<boolean>;
  lockNow: () => void;
  unlock: () => void;
  resetActivity: () => void;
  clearSecurity: () => Promise<void>;
}

const SecurityContext = createContext<SecurityCtx | undefined>(undefined);

async function hashPin(pin: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `ironcorps::${pin}`
  );
}

export function SecurityProvider({ children }: { children: React.ReactNode }) {
  const [pinEnabled, setPinEnabled] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [locked, setLocked] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const lastActivityRef = useRef<number>(Date.now());

  // initial load
  useEffect(() => {
    (async () => {
      try {
        const pinHash = await storage.secureGet<string>(PIN_HASH_KEY, "");
        const bio = await storage.secureGet<string>(BIOMETRIC_KEY, "");
        setPinEnabled(!!pinHash);
        setBiometricEnabled(bio === "1");

        if (Platform.OS !== "web") {
          const hasHw = await LocalAuth.hasHardwareAsync();
          const enrolled = await LocalAuth.isEnrolledAsync();
          setBiometricAvailable(hasHw && enrolled);
        }

        // If a PIN is set, start in locked state
        if (pinHash) setLocked(true);
      } finally {
        setInitializing(false);
      }
    })();
  }, []);

  // AppState background/foreground lock
  useEffect(() => {
    if (!pinEnabled) return;
    const sub = AppState.addEventListener("change", async (state: AppStateStatus) => {
      if (state === "background" || state === "inactive") {
        await storage.secureSet(LAST_BG_KEY, Date.now());
      } else if (state === "active") {
        const last = await storage.secureGet<number>(LAST_BG_KEY, 0);
        if (last && Date.now() - last > AUTO_LOCK_MS) {
          setLocked(true);
        }
      }
    });
    return () => sub.remove();
  }, [pinEnabled]);

  // Idle timer for foreground auto-lock
  useEffect(() => {
    if (!pinEnabled || locked) return;
    const id = setInterval(() => {
      if (Date.now() - lastActivityRef.current > AUTO_LOCK_MS) {
        setLocked(true);
      }
    }, 30000);
    return () => clearInterval(id);
  }, [pinEnabled, locked]);

  const setPin = useCallback(async (pin: string) => {
    const h = await hashPin(pin);
    await storage.secureSet(PIN_HASH_KEY, h);
    setPinEnabled(true);
    setLocked(false);
    lastActivityRef.current = Date.now();
  }, []);

  const verifyPin = useCallback(async (pin: string): Promise<boolean> => {
    const stored = await storage.secureGet<string>(PIN_HASH_KEY, "");
    if (!stored) return false;
    const candidate = await hashPin(pin);
    const ok = candidate === stored;
    if (ok) {
      setLocked(false);
      lastActivityRef.current = Date.now();
    }
    return ok;
  }, []);

  const toggleBiometric = useCallback(async (enabled: boolean): Promise<boolean> => {
    if (enabled) {
      if (Platform.OS === "web") return false;
      const hasHw = await LocalAuth.hasHardwareAsync();
      const enrolled = await LocalAuth.isEnrolledAsync();
      if (!hasHw || !enrolled) return false;
      // Require successful biometric authentication before enabling
      const result = await LocalAuth.authenticateAsync({
        promptMessage: "AUTHORIZE BIOMETRIC LOCK",
        cancelLabel: "CANCEL",
      });
      if (!result.success) return false;
      await storage.secureSet(BIOMETRIC_KEY, "1");
      setBiometricEnabled(true);
      return true;
    } else {
      await storage.secureSet(BIOMETRIC_KEY, "0");
      setBiometricEnabled(false);
      return true;
    }
  }, []);

  const tryBiometricUnlock = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === "web") return false;
    if (!biometricEnabled) return false;
    try {
      const result = await LocalAuth.authenticateAsync({
        promptMessage: "UNLOCK IRON CORPS",
        cancelLabel: "USE PIN",
        fallbackLabel: "USE PIN",
      });
      if (result.success) {
        setLocked(false);
        lastActivityRef.current = Date.now();
        return true;
      }
    } catch {}
    return false;
  }, [biometricEnabled]);

  const lockNow = useCallback(() => {
    if (pinEnabled) setLocked(true);
  }, [pinEnabled]);

  const unlock = useCallback(() => {
    setLocked(false);
    lastActivityRef.current = Date.now();
  }, []);

  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  const clearSecurity = useCallback(async () => {
    await storage.secureRemove(PIN_HASH_KEY);
    await storage.secureRemove(BIOMETRIC_KEY);
    await storage.secureRemove(LAST_BG_KEY);
    setPinEnabled(false);
    setBiometricEnabled(false);
    setLocked(false);
  }, []);

  return (
    <SecurityContext.Provider
      value={{
        pinEnabled, biometricEnabled, biometricAvailable, locked, initializing,
        setPin, verifyPin, toggleBiometric, tryBiometricUnlock,
        lockNow, unlock, resetActivity, clearSecurity,
      }}
    >
      {children}
    </SecurityContext.Provider>
  );
}

export function useSecurity(): SecurityCtx {
  const ctx = useContext(SecurityContext);
  if (!ctx) throw new Error("useSecurity must be inside SecurityProvider");
  return ctx;
}
