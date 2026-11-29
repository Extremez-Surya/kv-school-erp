import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import {
  clearMobileSession,
  getMobileSession,
  type MobileSession,
} from "./src/lib/api";
import { LoginScreen } from "./src/screens/LoginScreen";
import { TeacherScreen } from "./src/screens/TeacherScreen";
import { FamilyScreen } from "./src/screens/FamilyScreen";

export default function App() {
  const [session, setSession] = useState<MobileSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void getMobileSession().then((s) => {
      setSession(s);
      setReady(true);
    });
  }, []);

  if (!ready) return null;

  async function handleLogout() {
    await clearMobileSession();
    setSession(null);
  }

  return (
    <>
      <StatusBar style="light" />
      {!session ? (
        <LoginScreen onLogin={setSession} />
      ) : session.user.role === "TEACHER" ? (
        <TeacherScreen session={session} onLogout={() => void handleLogout()} />
      ) : (
        <FamilyScreen session={session} onLogout={() => void handleLogout()} />
      )}
    </>
  );
}
