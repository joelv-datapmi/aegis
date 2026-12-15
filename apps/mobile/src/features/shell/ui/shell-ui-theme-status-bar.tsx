import { StatusBar } from 'expo-status-bar'

/**
 * Aegis's UI is dark-only (OpenDesign graphite), so the system bar always uses light icons.
 * Following the scaffold's Uniwind theme rendered dark icons on the graphite background when the
 * device was in light mode.
 */
export function ShellUiThemeStatusBar() {
  return <StatusBar animated style="light" />
}
