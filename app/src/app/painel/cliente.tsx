"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { call } from "./api";
import { sectorOf, uncheckedCouncil } from "@/lib/professions";
import { Area, Card, CardEyebrow, Field } from "./ui";

type Account = { id: string; name: string; managed: boolean; attention: number };

export function AccountSwitcher({ canCreate, onCreate }: { canCreate: boolean; onCreate: () => void }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activeId, setActiveId] = useState("");

  useEffect(() => {
    let alive = true;
    call<{ activeId: string; accounts: Account[] }>("/api/clients").then((result) => {
      if (!alive || !result.ok) return;
      setAccounts(result.data.accounts);
      setActiveId(result.data.activeId);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function change(id: string) {
    const result = await call("/api/clients/active", "POST", { id });
    // Recarrega tudo: nenhum dado do cliente anterior pode ficar na tela.
    if (result.ok) window.location.assign("/painel");
  }

  if (accounts.length < 2 && !canCreate) return null;
  return (
    <div className="px-5 pb-4">
      {accounts.length > 1 && (
        <label className="block text-xs text-[#8FA3B8]">
          Conta aberta (número: posts a resolver)
          <select value={activeId} onChange={(e) => change(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-[#071120] px-3 py-2.5 text-sm font-semibold text-[#ECEFF4]">
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}{account.attention ? ` (${account.attention})` : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      {canCreate && (
        <button type="button" onClick={onCreate} className="mt-2 text-sm font-semibold text-[#7DC8F5] underline">
          Novo cliente
        </button>
      )}
    </div>
  );
}

type Profile = { profession: string; professionalName: string; registration: string; areas: string; networks: string[]; weekdays: number[]; postTime: string; primaryColor: string; accentColor: string; logoAssetId?: string | null };
const EMPTY: Profile = { profession: "", professionalName: "", registration: "", areas: "", networks: ["linkedin"], weekdays: [1, 3, 5], postTime: "09:00", primaryColor: "#14213D", accentColor: "#C8A24A" };
const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((value) => value !== item) : [...list, item]);

function ProfileFields({ profile, setProfile }: { profile: Profile; setProfile: (profile: Profile) => void }) {
  const set = (patch: Partial<Profile>) => setProfile({ ...profile, ...patch });
  const lawyer = sectorOf(profile.profession) === "advocacia";
  const council = uncheckedCouncil(profile.profession);
  return (
    <>
      <div>
        <Field label="Profissão" value={profile.profession} onChange={(v) => set({ profession: v })} minLength={3} placeholder="Arquiteta, contador, advogada, consultor de RH" />
        {profile.profession.trim().length > 2 && (
          <p className="mt-2 text-xs text-[#8FA3B8]">
            {lawyer ? "Revisão pelas regras de publicidade da OAB." : council ? `Revisão geral. As regras de publicidade do ${council} ainda não estão no Cortex: leia cada texto com elas em mente antes de enviar.` : "Revisão geral: promessas exageradas, dados sem fonte e afirmações arriscadas."}
          </p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome profissional" value={profile.professionalName} onChange={(v) => set({ professionalName: v })} minLength={3} placeholder="Ana Souza" />
        <Field label={lawyer ? "Inscrição na OAB" : "Registro no conselho (se houver)"} value={profile.registration} onChange={(v) => set({ registration: v })} required={lawyer} placeholder={lawyer ? "OAB/BA 12.345" : "CRC-BA 12345/O"} />
      </div>
      <Area label="Áreas de atuação" value={profile.areas} onChange={(v) => set({ areas: v })} rows={2} minLength={3} placeholder="O que ele faz e quer divulgar" />
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Redes</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {[["linkedin", "LinkedIn"], ["instagram", "Instagram"]].map(([id, label]) => (
            <label key={id} className="flex items-center gap-2"><input type="checkbox" checked={profile.networks.includes(id)} onChange={() => set({ networks: toggle(profile.networks, id) })} className="size-4 accent-[#F5A623]" />{label}</label>
          ))}
        </div>
        {profile.networks.includes("instagram") && <p className="mt-2 text-xs text-[#F5A623]">O Instagram do cliente ainda depende da liberação da Meta. Até lá, o texto e a arte saem prontos para publicar à mão.</p>}
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Dias de publicação</legend>
        <div className="flex flex-wrap gap-2 text-sm">
          {DAYS.map((label, day) => {
            const on = profile.weekdays.includes(day);
            return <button key={label} type="button" aria-pressed={on} onClick={() => set({ weekdays: toggle(profile.weekdays, day) })} className={`min-w-12 rounded-lg border px-3 py-2 font-semibold ${on ? "border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]" : "border-white/15 text-[#D6D3C4]"}`}>{label}</button>;
          })}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Horário (Brasília)" type="time" value={profile.postTime} onChange={(v) => set({ postTime: v })} />
        <ColorField label="Cor principal" value={profile.primaryColor} onChange={(v) => set({ primaryColor: v })} />
        <ColorField label="Cor de destaque" value={profile.accentColor} onChange={(v) => set({ accentColor: v })} />
      </div>
    </>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-12 w-full cursor-pointer rounded-xl border border-white/10 bg-[#0A1728] p-1.5" />
    </label>
  );
}

export function NewClientForm({ notify }: { notify: (message: string) => void }) {
  const [profile, setProfile] = useState(EMPTY);
  const [name, setName] = useState("");
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState("claro, próximo e didático");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call("/api/clients", "POST", { ...profile, name, audience, tone }, "Não foi possível criar o cliente");
    if (result.ok) return window.location.assign("/painel");
    setBusy(false);
    notify(result.message);
  }

  return (
    <Card className="max-w-3xl">
      <p className="text-sm text-[#D6D3C4]">Cada cliente tem uma conta separada, com texto, marca e redes próprios.</p>
      <form className="mt-5 space-y-5" onSubmit={submit}>
        <Field label="Empresa ou cliente" value={name} onChange={setName} minLength={2} />
        <ProfileFields profile={profile} setProfile={setProfile} />
        <Field label="Para quem ele escreve" value={audience} onChange={setAudience} minLength={3} placeholder="Pequenas empresas que estão contratando a primeira equipe" />
        <Field label="Tom do texto" value={tone} onChange={setTone} minLength={3} />
        <button type="submit" disabled={busy} className="rounded-full bg-[#F5A623] px-6 py-3 font-black text-[#071120] disabled:opacity-60">{busy ? "Criando..." : "Criar cliente"}</button>
      </form>
    </Card>
  );
}

type Linkedin = { connected: boolean; displayName: string | null; tokenExpiresAt: string | null; expiringSoon: boolean };

export function ClienteSection({ notify, linkedin }: { notify: (message: string) => void; linkedin?: Linkedin }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await call<{ profile: Profile | null }>("/api/client-profile");
    if (result.ok) setProfile(result.data.profile);
  }, []);
  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
  }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call("/api/client-profile", "PUT", profile, "Não foi possível salvar");
    setBusy(false);
    notify(result.ok ? "Dados salvos. Valem para os próximos textos e artes." : result.message);
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("logo", file);
    const result = await call<{ logoAssetId: string }>("/api/client-profile/logo", "POST", form, "Não foi possível enviar o logo");
    if (result.ok) setProfile((current) => current && { ...current, logoAssetId: result.data.logoAssetId });
    notify(result.ok ? "Logo salvo. Vale para as próximas artes." : result.message);
  }

  async function connectLink() {
    const result = await call<{ url: string }>("/api/client-links", "POST", {}, "Não foi possível criar o link");
    if (result.ok) setLink(result.data.url);
    else notify(result.message);
  }

  if (!profile) return <p className="text-sm text-[#8FA3B8]">Carregando...</p>;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
      <Card>
        <CardEyebrow>Identidade</CardEyebrow>
        <form className="mt-4 space-y-5" onSubmit={save}>
          <ProfileFields profile={profile} setProfile={setProfile} />
          <button type="submit" disabled={busy} className="rounded-full bg-[#F5A623] px-6 py-3 font-black text-[#071120] disabled:opacity-60">{busy ? "Salvando..." : "Salvar dados"}</button>
        </form>
      </Card>
      <div className="space-y-6">
        <Card>
          <CardEyebrow>LinkedIn do cliente</CardEyebrow>
          <p className="mt-3 text-sm text-[#D6D3C4]">
            {linkedin?.connected
              ? `Conectado como ${linkedin.displayName ?? "conta do cliente"}, até ${linkedin.tokenExpiresAt ? new Date(linkedin.tokenExpiresAt).toLocaleDateString("pt-BR") : "data não informada"}.${linkedin.expiringSoon ? " Envie um novo link para renovar." : ""}`
              : "Ainda não conectado. O próprio cliente autoriza, pelo link abaixo. Posts já aprovados entram na fila assim que ele conectar."}
          </p>
          <button type="button" onClick={connectLink} className="mt-4 rounded-full border border-[#7DC8F5]/50 px-5 py-2 text-sm font-bold text-[#7DC8F5]">Criar link de conexão</button>
          {link && <CopyLink url={link} note="Vale 7 dias e só pode ser usado uma vez." />}
        </Card>
        <Card>
          <CardEyebrow>Logo</CardEyebrow>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {profile.logoAssetId && <div className="mt-3 inline-block rounded-xl p-4" style={{ backgroundColor: profile.primaryColor }}><img src={`/api/media/${profile.logoAssetId}`} alt="Logo atual" className="max-h-20" /></div>}
          <label className="mt-3 block text-sm text-[#D6D3C4]">
            PNG com fundo transparente funciona melhor.
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => upload(e.target.files?.[0])} className="mt-2 block w-full text-sm" />
          </label>
        </Card>
      </div>
    </div>
  );
}

export function CopyLink({ url, note }: { url: string; note: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 rounded-xl bg-[#071120] p-3 text-sm">
      <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Link para enviar ao cliente" className="w-full bg-transparent text-[#ECEFF4] outline-none" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[#8FA3B8]">{note} Copie agora: ele não aparece de novo.</span>
        <button type="button" onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true)).catch(() => null)} className="font-bold text-[#F5A623]">{copied ? "Copiado" : "Copiar link"}</button>
      </div>
    </div>
  );
}
