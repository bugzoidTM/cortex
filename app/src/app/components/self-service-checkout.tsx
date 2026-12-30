"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { friendlyApiError } from "./console-copy";
import { PLANS, PlanId } from "./plans";

type Payment = { paymentLinkUrl: string | null; brCode: string | null; qrCodeImage: string | null };

const initialForm = { plan: "starter" as PlanId, name: "", company: "", email: "", password: "", phone: "", taxID: "" };
const POLL_MS = 5_000;

export function SelfServiceCheckout() {
  const [form, setForm] = useState(initialForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [paid, setPaid] = useState(false);

  // "Assinar o Pro" na seção de planos chega aqui como ?plano=pro.
  useEffect(() => {
    const chosen = PLANS.find((plan) => plan.id === new URLSearchParams(window.location.search).get("plano"));
    // Leitura única do query param após o mount, evitando mismatch de hidratação SSR/cliente.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (chosen) setForm((current) => ({ ...current, plan: chosen.id }));
  }, []);

  // O checkout já deixa o cliente logado: acompanhamos a assinatura até o Pix ser confirmado.
  useEffect(() => {
    if (!payment || paid) return;
    const timer = window.setInterval(async () => {
      const response = await fetch("/api/billing", { cache: "no-store" }).catch(() => null);
      const data = response?.ok ? await response.json().catch(() => null) : null;
      if (data?.subscription?.status === "ACTIVE") {
        setPaid(true);
        window.location.href = "/painel?assinatura=ativa";
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [payment, paid]);

  async function handleCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(friendlyApiError(payload, response.status, "Não foi possível gerar o Pix"));
      setPayment(payload.checkout);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível gerar o Pix.");
    } finally {
      setBusy(false);
    }
  }

  if (payment) return <PixPayment payment={payment} paid={paid} />;

  return (
    <div id="assinar" className="rounded-[1.75rem] border border-[#F5A623]/30 bg-[#0C1A2E] p-6">
      <h3 className="text-2xl font-black">Assinar um plano</h3>
      <p className="mt-2 text-sm leading-6 text-[#D6D3C4]">Pague com Pix e comece a usar assim que o pagamento for confirmado. A IA já vem pronta, sem configurar nada.</p>

      <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={handleCheckout}>
        <fieldset className="grid gap-3 md:col-span-2 md:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold text-[#ECEFF4]">Plano</legend>
          {PLANS.map((plan) => (
            <label key={plan.id} className={`cursor-pointer rounded-2xl border p-4 transition focus-within:outline-2 focus-within:outline-[#F5A623] ${form.plan === plan.id ? "border-[#F5A623] bg-[#F5A623]/10" : "border-white/10 bg-[#071120]"}`}>
              <input type="radio" name="plano" className="sr-only" checked={form.plan === plan.id} onChange={() => setForm({ ...form, plan: plan.id })} />
              <b>{plan.name}</b>
              <span className="mt-1 block text-[#F5A623]">{plan.price} por mês</span>
              <span className="mt-1 block text-xs text-[#D6D3C4]">{plan.volume}</span>
            </label>
          ))}
        </fieldset>
        <Input label="Seu nome" value={form.name} onChange={(name) => setForm({ ...form, name })} autoComplete="name" minLength={2} required />
        <Input label="Empresa ou marca" value={form.company} onChange={(company) => setForm({ ...form, company })} autoComplete="organization" minLength={2} required />
        <Input label="E-mail" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} autoComplete="email" required />
        <Input label="Senha (mínimo 12 caracteres)" type="password" value={form.password} onChange={(password) => setForm({ ...form, password })} autoComplete="new-password" minLength={12} required />
        <Input label="Telefone (opcional)" type="tel" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} autoComplete="tel" />
        <Input label="CPF ou CNPJ (opcional)" value={form.taxID} onChange={(taxID) => setForm({ ...form, taxID })} />
        <p className="text-xs leading-5 text-[#8FA3B8] md:col-span-2">
          Já tem conta? Use o mesmo e-mail e senha. Ao continuar, você concorda com os <Link className="underline" href="/termos">Termos de Uso</Link> e a <Link className="underline" href="/privacidade">Política de Privacidade</Link>. Cancele quando quiser; em até 7 dias, devolvemos o valor.
        </p>
        <button type="submit" disabled={busy} className="rounded-full bg-[#F5A623] px-6 py-4 font-black text-[#071120] disabled:opacity-60 md:col-span-2">
          {busy ? "Gerando o Pix..." : "Gerar Pix"}
        </button>
      </form>

      {message && <p role="alert" className="mt-4 rounded-2xl bg-[#F5A623]/10 px-4 py-3 text-sm text-[#F9E6BC]">{message}</p>}
    </div>
  );
}

function PixPayment({ payment, paid }: { payment: Payment; paid: boolean }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!payment.brCode) return;
    await navigator.clipboard.writeText(payment.brCode).then(() => setCopied(true), () => setCopied(false));
  }

  return (
    <div id="assinar" className="rounded-[1.75rem] border border-[#F5A623]/30 bg-[#0C1A2E] p-6">
      <h3 className="text-2xl font-black">Pague com Pix para liberar</h3>
      <p aria-live="polite" className="mt-2 text-sm leading-6 text-[#D6D3C4]">
        {paid ? "Pagamento confirmado. Abrindo seu painel..." : "Sua conta foi criada. Assim que o pagamento cair, esta página abre o painel sozinha. O link também foi para o seu e-mail."}
      </p>
      {payment.qrCodeImage && (
        // eslint-disable-next-line @next/next/no-img-element -- QR vem pronto da Woovi, sem otimização a fazer
        <img src={payment.qrCodeImage} alt="QR Code do Pix" width={220} height={220} className="mt-5 rounded-xl bg-white p-3" />
      )}
      {payment.brCode && (
        <div className="mt-5">
          <label className="text-sm font-semibold" htmlFor="pix-copia-e-cola">Pix copia e cola</label>
          <textarea id="pix-copia-e-cola" className="mt-2 min-h-24 w-full rounded-xl border border-white/10 bg-[#071120] p-3 text-xs" readOnly value={payment.brCode} />
          <button type="button" onClick={copy} className="mt-2 rounded-full bg-[#F5A623] px-5 py-2.5 font-black text-[#071120]">{copied ? "Código copiado" : "Copiar código"}</button>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-5 text-sm font-bold text-[#F5A623]">
        {payment.paymentLinkUrl && <a className="underline" href={payment.paymentLinkUrl} target="_blank" rel="noreferrer">Abrir página de pagamento</a>}
        <a className="underline" href="/painel">Ir para o painel</a>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; minLength?: number; autoComplete?: string }) {
  return (
    <label className="block text-sm font-semibold text-[#ECEFF4]">
      {label}
      <input className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#071120] px-4 py-3 font-normal text-[#ECEFF4] outline-none transition focus:border-[#F5A623]" value={value} onChange={(event) => onChange(event.target.value)} {...rest} />
    </label>
  );
}
