import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { installKioskGuards } from "./kiosk.ts";
import "./styles.css";

installKioskGuards();

/** Unerwarteter Fehler: kurz ein ruhiger Bildschirm, dann sauberer Neustart der App (alles vergessen). */
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    window.setTimeout(() => location.reload(), 4000);
  }
  render() {
    if (this.state.broken)
      return (
        <div className="screen center">
          <h2>Die Kerzen flackern kurz …</h2>
          <p className="lead small">Gleich geht es weiter.</p>
        </div>
      );
    return this.props.children;
  }
}

// Fehler außerhalb von React nie sichtbar machen
window.addEventListener("error", (e) => e.preventDefault());
window.addEventListener("unhandledrejection", (e) => e.preventDefault());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Guard>
      <App />
    </Guard>
  </StrictMode>,
);
