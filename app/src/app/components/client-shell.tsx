// Moldura das páginas que o cliente atendido abre pelo link, quase sempre no celular.
export function ClientShell({ title, eyebrow, children }: { title: string; eyebrow?: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#F3F5F8] px-4 py-8 text-[#1B2636] sm:py-14">
      <div className="mx-auto max-w-2xl text-[17px] leading-7">
        {eyebrow && <p className="font-semibold text-[#4A5A70]">{eyebrow}</p>}
        <h1 className="mb-3 mt-1 text-3xl font-bold leading-tight tracking-tight text-balance">{title}</h1>
        {children}
        <p className="mt-10 border-t border-[#D5DCE5] pt-5 text-sm text-[#4A5A70]">
          Página preparada pela Nutef. Dúvidas sobre seus dados: <a className="underline" href="/privacidade">política de privacidade</a>.
        </p>
      </div>
    </main>
  );
}
