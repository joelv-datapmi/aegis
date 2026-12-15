import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { createMMKV } from 'react-native-mmkv';

const storage = createMMKV({ id: 'ripcord' });
const K = { onboarded: 'rc_onboarded', mode: 'rc_mode', demo: 'rc_demo', prefs: 'rc_prefs', session: 'rc_session' };

export interface Prefs { exitAlerts: boolean; whaleAlerts: boolean; biometric: boolean }
export type Mode = 'demo' | 'live';

interface RcState {
  onboarded: boolean; mode: Mode; sessionToken: string | null; prefs: Prefs;
  completeOnboarding(): void; setMode(m: Mode): void; setSession(t: string | null): void; setPref<K2 extends keyof Prefs>(k: K2, v: Prefs[K2]): void;
  toast: string | null; showToast(msg: string): void;
}
const Ctx = createContext<RcState | null>(null);

export function RcProvider({ children }: { children: ReactNode }) {
  const [onboarded, setOnboarded] = useState(() => storage.getBoolean(K.onboarded) ?? false);
  const [mode, setModeState] = useState<Mode>(() => (storage.getString(K.mode) === 'live' ? 'live' : 'demo'));
  const [sessionToken, setSessionState] = useState<string | null>(() => storage.getString(K.session) ?? null);
  const [toast, setToast] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(() => {
    try { const raw = storage.getString(K.prefs); if (raw) return { exitAlerts: true, whaleAlerts: true, biometric: false, ...JSON.parse(raw) }; } catch { /* default */ }
    return { exitAlerts: true, whaleAlerts: true, biometric: false };
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  }, []);

  const value = useMemo<RcState>(() => ({
    onboarded, mode, sessionToken, prefs, toast, showToast,
    completeOnboarding() { storage.set(K.onboarded, true); setOnboarded(true); },
    setMode(m) { storage.set(K.mode, m); setModeState(m); },
    setSession(t) { if (t) storage.set(K.session, t); else storage.remove(K.session); setSessionState(t); },
    setPref(k, v) { setPrefs((p) => { const next = { ...p, [k]: v }; storage.set(K.prefs, JSON.stringify(next)); return next; }); },
  }), [onboarded, mode, sessionToken, prefs, toast, showToast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRc() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useRc outside RcProvider');
  return v;
}
