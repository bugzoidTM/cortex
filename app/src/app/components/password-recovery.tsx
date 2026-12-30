"use client";

import { FormEvent, useState } from "react";

const RESET_ERRORS: Record<string, string> = {
  invalid_or_expired_token: "Este link já foi usado ou passou de 1 hora. Peça um novo.",
  invalid_input: "A nova senha precisa ter pelo menos 12 caracteres.",
  rate_limited: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
};

const inputClass = "w-full rounded-xl border border-white/10 bg-[#071120] px-4 py-3 text-[#ECEFF4] outline-none transition focus:border-[#F5A623]";

// "Esqueci minha senha": pede o link por e-mail ou, com o token do link, define a senha nova.
export function PasswordRecovery({ resetToken, onDone }: { resetToken: string | null; onDone: (message: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(url: string, body: unknown): Promise<string | null> {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (response.ok) return null;
      const payload = await response.json().catch(() => null);
      return RESET_ERRORS[payload?.error as string] ?? "Não foi possível concluir agora. Tente de novo em instantes.";
    } catch {
      return "Sem conexão. Verifique sua internet e tente de novo.";
    } finally {
      setBusy(false);
    }
  }

  async function requestLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = await send("/api/auth/forgot-password", { email });
    setMessage(error ?? "Se este e-mail tiver conta, o link chega em instantes e vale por 1 hora. Confira também o spam.");
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = await send("/api/auth/reset-password", { token: resetToken, password });
    if (error) setMessage(error);
    else onDone("Senha redefinida. Entre com a nova senha.");
  }

  return (
    <div className="mt-5">
      {resetToken ? (
        <form className="space-y-3" onSubmit={savePassword}>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-[#ECEFF4]">Nova senha (mínimo 12 caracteres)</span>
            <input className={inputClass} type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button type="submit" disabled={busy} className="w-full rounded-full bg-[#F5A623] px-6 py-3 font-black text-[#071120] disabled:opacity-60">Redefinir senha</button>
        </form>
      ) : (
        <form className="space-y-3" onSubmit={requestLink}>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-[#ECEFF4]">E-mail da conta</span>
            <input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button type="submit" disabled={busy} className="w-full rounded-full border border-[#F5A623]/50 px-6 py-3 font-bold text-[#F5A623] disabled:opacity-60">Enviar link de redefinição</button>
        </form>
      )}
      {message && <p aria-live="polite" className="mt-3 text-sm text-[#7DC8F5]">{message}</p>}
    </div>
  );
}
