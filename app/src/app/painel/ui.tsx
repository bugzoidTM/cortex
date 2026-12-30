// Peças visuais compartilhadas pelas seções do painel.
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-[#0C1A2E] p-5 ${className}`}>{children}</div>;
}

export function CardEyebrow({ children, tone = "blue" }: { children: React.ReactNode; tone?: "blue" | "amber" | "red" }) {
  const color = tone === "amber" ? "text-[#F5A623]" : tone === "red" ? "text-red-300" : "text-[#7DC8F5]";
  return <p className={`text-sm font-bold uppercase tracking-[0.2em] ${color}`}>{children}</p>;
}

export function Field({
  label,
  value,
  onChange,
  type = "text",
  minLength,
  placeholder,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  minLength?: number;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-[#ECEFF4]">{label}</span>
      <input
        className="w-full rounded-xl border border-white/10 bg-[#0A1728] px-4 py-3 text-[#ECEFF4] outline-none transition focus:border-[#F5A623]"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        minLength={minLength}
        placeholder={placeholder}
        required={required}
      />
    </label>
  );
}

export function Area({ label, value, onChange, rows = 3, minLength, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows?: number; minLength?: number; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-[#ECEFF4]">{label}</span>
      <textarea
        className="w-full rounded-xl border border-white/10 bg-[#0A1728] px-4 py-3 text-[#ECEFF4] outline-none transition focus:border-[#F5A623]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        minLength={minLength}
        placeholder={placeholder}
        required={minLength !== undefined}
      />
    </label>
  );
}

export function StatusPill({ status, labels, tone }: { status: string; labels: Record<string, string>; tone: "good" | "bad" | "wait" }) {
  const cls = tone === "bad" ? "bg-red-500/15 text-red-300" : tone === "good" ? "bg-emerald-500/15 text-emerald-300" : "bg-[#2487D8]/15 text-[#7DC8F5]";
  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${cls}`}>{labels[status] ?? status}</span>;
}

export function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-white/8 bg-[#0A1728] p-3">
      <p className="text-2xl font-black text-[#F5A623]">{value}</p>
      <p className="mt-0.5 text-xs text-[#8FA3B8]">{label}</p>
    </div>
  );
}
