import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  mobileApiFetch,
  saveMobileSession,
  type MobileSession,
} from "../lib/api";

const DEMO_USERS = [
  { label: "Teacher", id: "KV-TCH-101" },
  { label: "Student", id: "KV-S-2026-0001" },
  { label: "Parent", id: "KV-P-9811000001" },
];

export function LoginScreen({
  onLogin,
}: {
  onLogin: (session: MobileSession) => void;
}) {
  const [loginId, setLoginId] = useState("KV-TCH-101");
  const [password, setPassword] = useState("KvDwarka@2026");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    setError(null);
    setLoading(true);
    try {
      const session = await mobileApiFetch<MobileSession>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ loginId, password }),
      });
      await saveMobileSession(session);
      onLogin(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.badge}>KENDRIYA VIDYALAYA SEC 5 DWARKA</Text>
        <Text style={styles.title}>KV Smart Campus</Text>
        <Text style={styles.subtitle}>
          Unified App for Teachers, Students &amp; Parents
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Quick Demo Login</Text>
        <View style={styles.demoRow}>
          {DEMO_USERS.map((u) => (
            <TouchableOpacity
              key={u.id}
              style={[
                styles.demoChip,
                loginId === u.id && styles.demoChipActive,
              ]}
              onPress={() => {
                setLoginId(u.id);
                setPassword("KvDwarka@2026");
              }}
            >
              <Text
                style={[
                  styles.demoChipText,
                  loginId === u.id && styles.demoChipTextActive,
                ]}
              >
                {u.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>School ID</Text>
        <TextInput
          style={styles.input}
          value={loginId}
          onChangeText={setLoginId}
          autoCapitalize="characters"
          placeholder="e.g. KV-TCH-101"
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={styles.button}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign In</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
    justifyContent: "center",
    padding: 20,
  },
  header: { marginBottom: 24 },
  badge: {
    color: "#818cf8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 6,
  },
  title: { color: "#fff", fontSize: 28, fontWeight: "800" },
  subtitle: { color: "#94a3b8", fontSize: 14, marginTop: 4 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    gap: 10,
  },
  label: { fontSize: 12, fontWeight: "600", color: "#475569", marginTop: 4 },
  demoRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  demoChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
  },
  demoChipActive: {
    backgroundColor: "#eef2ff",
    borderColor: "#4f46e5",
  },
  demoChipText: { fontSize: 12, fontWeight: "600", color: "#475569" },
  demoChipTextActive: { color: "#4f46e5" },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  error: { color: "#dc2626", fontSize: 13 },
  button: {
    backgroundColor: "#4f46e5",
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
