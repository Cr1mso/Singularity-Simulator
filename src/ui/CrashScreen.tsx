// If anything in the game throws while drawing, show what went wrong and a way out instead of a blank page.
import { Component, type ErrorInfo, type ReactNode } from "react";

interface State {
  error: Error | null;
  where: string;
}

const SAVE_KEYS = ["sis.save", "sis.arena"];

export class CrashGuard extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, where: "" };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Singularity Simulator crashed:", error, info.componentStack);
    this.setState({ where: (info.componentStack ?? "").trim().split("\n").slice(0, 6).join("\n") });
  }

  private details(): string {
    const e = this.state.error;
    return [`${e?.name ?? "Error"}: ${e?.message ?? ""}`, (e?.stack ?? "").split("\n").slice(1, 9).join("\n"), "Drawn in:", this.state.where].join("\n");
  }

  private copy = () => {
    void navigator.clipboard?.writeText(this.details()).catch(() => {});
  };

  private downloadSave = () => {
    try {
      const saves: Record<string, string> = {};
      for (const k of SAVE_KEYS) {
        const v = localStorage.getItem(k);
        if (v) saves[k] = v;
      }
      const blob = new Blob([JSON.stringify({ error: this.details(), saves })], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "singularity-save.json";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      // storage unavailable: nothing to download
    }
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash">
        <div className="crash-box">
          <p className="eyebrow">Something broke</p>
          <h2>The game hit an error</h2>
          <p>Your save is untouched. Send the details below (or the save file) to get it fixed.</p>
          <pre className="crash-details">{this.details()}</pre>
          <div className="btn-row">
            <button className="primary-btn" onClick={() => this.setState({ error: null, where: "" })}>
              Try again
            </button>
            <button className="secondary-btn" onClick={() => window.location.reload()}>
              Back to menu
            </button>
            <button className="secondary-btn" onClick={this.copy}>
              Copy details
            </button>
            <button className="secondary-btn" onClick={this.downloadSave}>
              Download save
            </button>
          </div>
        </div>
      </div>
    );
  }
}
