import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { useData } from "../context";
import { Logo, Spinner, useToast } from "../components/ui";

export function LoginPage() {
  const { login } = useData();
  const { push } = useToast();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return;
    setBusy(true);
    try {
      await login(pin.trim());
    } catch (error: any) {
      push(error.message || "PIN incorrecto", "error");
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <Logo />
        <div className="login-icon"><LockKeyhole size={24} /></div>
        <h1>Ingresá a Poroto Mayorista</h1>
        <p>El catálogo, los pedidos y los precios están protegidos. Poné el PIN para continuar.</p>
        <form onSubmit={submit} className="form">
          <label className="field">
            <span>PIN de acceso</span>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              autoFocus
              autoComplete="current-password"
            />
          </label>
          <button className="btn btn--primary btn--full btn--lg" disabled={busy || !pin.trim()}>
            {busy ? <Spinner /> : "Entrar"}
          </button>
        </form>
        <p className="login-foot">Poroto Petshop · Mayorista</p>
      </div>
    </div>
  );
}
