import Image from "next/image";
import Link from "next/link";
import { AuthCard } from "./components/auth-card";
import { PLANS } from "./components/plans";
import { INSTAGRAM_NOTICE } from "./components/social-availability";
import { SelfServiceCheckout } from "./components/self-service-checkout";

// Temas, textos e artes de exemplo saíram do próprio Cortex, para uma arquiteta fictícia.
const sampleThemes = [
  ["seg", "Por onde começar a reforma do primeiro apartamento?"],
  ["qua", "Derrubar a parede sempre deixa o apartamento mais funcional?"],
  ["sex", "O sofá cabe na planta, mas será que entra no apartamento?"],
  ["seg", "Tomadas esquecidas viram extensão pela casa"],
  ["qua", "Trocar a pia de lugar não é só mudar o armário"],
  ["sex", "Armário até o teto: mais espaço, com acesso planejado"],
];

const samplePost = [
  "Antes de comprar o sofá, confira se ele consegue chegar até a sala. Caber na planta não garante que ele passe pelo caminho.",
  "• Meça a entrada do prédio e a porta do apartamento: a passagem livre pode ser menor que a largura da porta, por causa de batentes e maçanetas.",
  "• Olhe o corredor e as curvas: um sofá comprido pode passar em linha reta e ficar preso na hora de virar.",
  "• Confira a abertura e o espaço interno do elevador: não basta que a porta abra; o móvel também precisa caber lá dentro.",
  "• Pergunte à loja as medidas da embalagem e se alguma parte pode ser retirada: pés, braços ou caixas separadas podem mudar a forma de transporte.",
  "• Converse com o condomínio sobre a entrega: pode haver regras para usar o elevador de serviço ou proteger as áreas comuns.",
  "As escadas também merecem atenção se forem uma alternativa ao elevador. Patamares e curvas precisam ter espaço para a passagem do móvel.",
  "Se você já está com o sofá salvo no carrinho e a trena sobre a bancada, é hora de olhar o caminho até a sala.",
];

const howItWorks = [
  { title: "Preencha seu perfil", description: "Profissão, áreas, público, cores, logo e os dias em que quer publicar. Leva poucos minutos e vale para todas as pautas." },
  { title: "Crie a pauta", description: "O Cortex escolhe 12 temas da sua área e escreve cada post, com a arte pronta. Se quiser, mande temas e dados seus." },
  { title: "Leia e aprove", description: "Aprove como está, edite, peça para escrever de novo ou descarte. Mudou o texto? Ele passa pela revisão outra vez." },
  { title: "Sai na data marcada", description: "Com o LinkedIn conectado, o Cortex publica cada post aprovado no dia e na hora do seu perfil." },
];

const reviews = [
  { title: "Promessa de resultado", description: "Resultado garantido, cura, lucro certo e “sem risco” seguram o post. Para advogados, valem também as regras de publicidade da OAB (Provimento 205/2021)." },
  { title: "Dado sem origem", description: "Lei, prazo, valor ou número que você não informou segura o post até você conferir na fonte." },
  { title: "Uma segunda leitura", description: "Outra passada de IA procura afirmação errada, absoluta demais ou sem a ressalva que faria falta." },
];

const outcomes = [
  ["Pacote de conteúdo com IA", "Um tema avulso vira material para vários formatos, a partir de um briefing curto."],
  ["Voz da marca", "Tom, público, promessa e restrições ficam cadastrados e orientam cada pacote."],
  ["Controle de consumo", "Cada geração registra o modelo, o uso, o custo estimado e o histórico da sua marca."],
];

const socialFlow = [
  {
    label: "Conecte",
    title: "Instagram e LinkedIn da sua marca",
    description:
      "O responsável pela conta autoriza o Cortex pelo login oficial de cada rede. A autorização é dada pelo próprio titular e pode ser revogada a qualquer momento.",
  },
  {
    label: "Aprove",
    title: "Nada sai sem revisão humana",
    description:
      "Cada post gerado fica pendente até alguém da marca aprovar o texto e a imagem. Sem aprovação explícita, o Cortex não publica.",
  },
  {
    label: "Publique",
    title: "Publicação e agendamento em nome do cliente",
    description:
      "Depois de aprovado, o Cortex publica na conta da própria marca — na hora ou na data agendada — e guarda o histórico do que foi publicado.",
  },
];

// Mesmos itens pedidos à IA em lib/llm-gateway.ts (buildMessages).
const packageItems = ["Post para LinkedIn", "Roteiro para Reels e TikTok", "Estrutura de carrossel", "Três legendas curtas", "Cinco ganchos de abertura", "E-mail ou newsletter", "Checklist e notas de revisão"];

const pricing = [
  { title: "Teste de 14 dias", value: "Grátis", body: "Sem cartão. Você usa a sua própria chave de API (OpenAI ou compatível), e o provedor cobra esse uso de você. A chave fica criptografada e é desativada no fim do teste.", href: "#testar", cta: "Começar o teste" },
  ...PLANS.map((plan) => ({
    title: plan.name,
    value: `${plan.price} por mês`,
    body: `IA incluída, sem precisar de chave: ${plan.volume}. Pagamento por Pix a cada mês, cancele quando quiser.`,
    href: `/?plano=${plan.id}#assinar`,
    cta: `Assinar o ${plan.name}`,
  })),
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#071120] text-[#ECEFF4]">
      <section className="relative isolate px-6 py-8 sm:px-10 lg:px-16">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_20%,rgba(27,157,224,0.30),transparent_32%),radial-gradient(circle_at_80%_10%,rgba(245,166,35,0.18),transparent_28%),linear-gradient(135deg,#071120_0%,#0C1A2E_48%,#10243a_100%)]" />
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl border border-[#2487D8]/40 bg-[#142A42] shadow-[0_0_28px_rgba(36,135,216,0.35)]">
              <span className="text-xl font-black text-[#F5A623]">C</span>
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight">Cortex</p>
              <p className="text-xs uppercase tracking-[0.28em] text-[#D6D3C4]">by Nutef</p>
            </div>
          </div>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-[#D6D3C4] md:flex">
            <a className="hover:text-[#F5A623]" href="#exemplo">Exemplo</a>
            <a className="hover:text-[#F5A623]" href="#como-funciona">Como funciona</a>
            <a className="hover:text-[#F5A623]" href="#revisao">Revisão</a>
            <a className="hover:text-[#F5A623]" href="#planos">Planos</a>
          </nav>
          <a
            href="/painel"
            className="rounded-full border border-[#F5A623]/40 px-5 py-2 text-sm font-semibold text-[#F5A623] transition hover:bg-[#F5A623] hover:text-[#071120]"
          >
            Entrar no Cortex
          </a>
        </div>

        <div className="mx-auto grid max-w-7xl gap-12 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-24">
          <div>
            <h1 className="max-w-3xl text-balance text-5xl font-black leading-[1.02] tracking-[-0.035em] sm:text-6xl">
              12 posts escritos, revisados e com arte. <span className="text-[#F5A623]">Nada sai sem o seu sim.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-[#D6D3C4]">
              Diga sua profissão, suas áreas e os dias em que quer publicar. O Cortex escolhe os temas, escreve cada texto, monta a arte com as suas cores e publica no seu LinkedIn o que você aprovar.
            </p>
            <div className="mt-9 flex flex-col gap-4 sm:flex-row">
              <a className="rounded-full bg-[#F5A623] px-7 py-4 text-center font-bold text-[#071120] transition hover:bg-[#ffb840]" href="#testar">
                Começar teste grátis de 14 dias
              </a>
              <a className="rounded-full border border-[#2487D8]/50 px-7 py-4 text-center font-bold text-[#ECEFF4] transition hover:bg-[#142A42]" href="#planos">
                Ver planos com IA incluída
              </a>
            </div>
            <p className="mt-6 max-w-xl text-sm leading-6 text-[#D6D3C4]">
              O teste pede a sua própria chave de IA (OpenAI ou compatível), e o provedor cobra esse uso de você. Não tem chave? Nos planos, a partir de {PLANS[0].price} por mês, a IA já vem incluída.
            </p>
          </div>

          <figure className="mx-auto w-full max-w-md lg:mr-0">
            <Image src="/exemplo/sofa.jpg" alt="Arte de exemplo com a frase: O sofá pode caber na sala e ficar preso no caminho" width={1080} height={1080} priority sizes="(min-width: 1024px) 28rem, 90vw" className="h-auto w-full rounded-2xl shadow-2xl shadow-black/40" />
            <figcaption className="mt-4 text-sm leading-6 text-[#D6D3C4]">
              Arte e texto feitos pelo Cortex para uma arquiteta fictícia. <a className="font-semibold text-[#F5A623] underline" href="#exemplo">Ler o post inteiro</a>
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="exemplo" className="px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <h2 className="max-w-3xl text-balance text-4xl font-black tracking-tight">Uma pauta de verdade, não um modelo para preencher.</h2>
          <p className="mt-5 max-w-2xl leading-8 text-[#D6D3C4]">
            A arquiteta do exemplo atende quem vai reformar o primeiro imóvel. Estes são os seis primeiros temas da pauta e o texto do terceiro, sem retoque.
          </p>
          <div className="mt-10 grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <ol className="divide-y divide-white/10 border-y border-white/10">
                {sampleThemes.map(([day, theme], index) => (
                  <li key={theme} className={`grid grid-cols-[3rem_1fr] gap-3 py-4 ${index === 2 ? "text-[#F5A623]" : ""}`}>
                    <span className="text-sm leading-6 text-[#8FA3B8]">{day}</span>
                    <span className="font-semibold leading-6">{theme}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-6 grid grid-cols-2 gap-4">
                <Image src="/exemplo/parede.jpg" alt="Arte de exemplo: Derrubar a parede pode custar espaço para armários" width={1080} height={1080} sizes="(min-width: 1024px) 16rem, 45vw" className="h-auto w-full rounded-xl" />
                <Image src="/exemplo/tomadas.jpg" alt="Arte de exemplo: A posição dos móveis também define onde pensar nas tomadas" width={1080} height={1080} sizes="(min-width: 1024px) 16rem, 45vw" className="h-auto w-full rounded-xl" />
              </div>
            </div>
            <article className="rounded-2xl bg-[#ECEFF4] p-6 text-[#142A42] sm:p-9">
              <h3 className="text-xl font-bold">O sofá cabe na planta, mas será que entra no apartamento?</h3>
              <div className="mt-5 max-w-prose space-y-4 leading-7">
                {samplePost.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                <p className="font-semibold">Marina Costa | Arquiteta</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section id="como-funciona" className="px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-[#2487D8]">Como funciona</p>
          <h2 className="mt-4 max-w-3xl text-balance text-4xl font-black tracking-tight">Do seu perfil ao post publicado, em quatro passos.</h2>
          <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks.map((step, index) => (
              <li key={step.title} className="border-t-2 border-[#2487D8]/50 pt-5">
                <h3 className="text-xl font-bold"><span className="text-[#F5A623]">{index + 1}.</span> {step.title}</h3>
                <p className="mt-3 leading-7 text-[#D6D3C4]">{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="revisao" className="px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="text-balance text-4xl font-black tracking-tight">Cada texto é revisado antes de chegar a você.</h2>
            <p className="mt-5 leading-8 text-[#D6D3C4]">
              Se a revisão encontra um problema, o Cortex reescreve. Se ele continua, o post fica retido, com o trecho e o motivo à vista.
            </p>
          </div>
          <div>
            <dl className="divide-y divide-white/10 border-y border-white/10">
              {reviews.map((item) => (
                <div key={item.title} className="grid gap-2 py-6 sm:grid-cols-[13rem_1fr] sm:gap-6">
                  <dt className="font-bold text-[#F5A623]">{item.title}</dt>
                  <dd className="leading-7 text-[#D6D3C4]">{item.description}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-sm leading-6 text-[#D6D3C4]">
              A revisão ajuda, mas não substitui a sua leitura. Fora da advocacia, as normas de publicidade do seu conselho ainda não estão no Cortex: confira-as antes de aprovar.
            </p>
          </div>
        </div>
      </section>

      <section id="publicacao" className="px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-[#2487D8]">Publicação nas redes sociais</p>
          <h2 className="mt-4 max-w-3xl text-4xl font-black tracking-tight">
            O Cortex publica nas redes da sua marca, com a sua autorização.
          </h2>
          {INSTAGRAM_NOTICE && (
            <p className="mt-6 max-w-3xl rounded-2xl border border-[#F5A623]/40 bg-[#F5A623]/10 p-4 text-sm leading-6 text-[#ECEFF4]">{INSTAGRAM_NOTICE}</p>
          )}
          <p className="mt-6 max-w-3xl leading-8 text-[#D6D3C4]">
            A Nutef opera o Cortex como provedora de tecnologia: cada cliente conecta as próprias contas
            comerciais e o Cortex agenda e publica o conteúdo em nome dele. Os dados recebidos das
            plataformas são usados apenas para exibir a conta conectada, publicar o conteúdo aprovado e
            registrar o resultado da publicação para o próprio cliente.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {socialFlow.map((step) => (
              <article key={step.label} className="rounded-[1.5rem] border border-white/10 bg-[#0C1A2E] p-6">
                <p className="text-sm font-bold uppercase tracking-[0.25em] text-[#F5A623]">{step.label}</p>
                <h3 className="mt-3 text-xl font-bold">{step.title}</h3>
                <p className="mt-4 leading-7 text-[#D6D3C4]">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="produto" className="px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-[#2487D8]">O que o Cortex faz além da pauta</p>
          <h2 className="mt-4 max-w-3xl text-balance text-4xl font-black tracking-tight">Para equipes que precisam publicar com consistência em mais de um formato.</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {outcomes.map(([title, body]) => (
              <div key={title}>
                <h3 className="text-xl font-bold text-[#F5A623]">{title}</h3>
                <p className="mt-3 leading-7 text-[#D6D3C4]">{body}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 max-w-3xl leading-7 text-[#D6D3C4]"><b className="text-[#ECEFF4]">Em cada pacote:</b> {packageItems.join(", ").toLowerCase().replace("linkedin", "LinkedIn").replace("reels", "Reels").replace("tiktok", "TikTok")}.</p>
        </div>
      </section>

      <section id="acesso" className="px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-[#2487D8]">Acesso ao produto</p>
            <h2 className="mt-4 text-4xl font-black tracking-tight">Entre na sua conta ou comece seu teste de 14 dias.</h2>
            <p className="mt-5 leading-8 text-[#D6D3C4]">
              Já tem conta? Entre. Se está chegando agora, há dois caminhos: testar grátis por 14 dias com a sua própria
              chave de API, ou assinar um plano com Pix e usar a IA incluída. Depois é só preencher o perfil e criar a primeira pauta.
            </p>
            <div className="mt-8 rounded-[1.5rem] border border-[#F5A623]/20 bg-[#F5A623]/10 p-6 text-[#F9E6BC]">
              <h3 className="font-black">Pagou, liberou</h3>
              <p className="mt-3 text-sm leading-6">Assim que o Pix é confirmado, o painel abre sozinho. Não é preciso enviar comprovante.</p>
            </div>
          </div>
          <div className="grid gap-6">
            <AuthCard />
            <SelfServiceCheckout />
          </div>
        </div>
      </section>

      <section id="planos" className="px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-7xl rounded-[2rem] border border-[#2487D8]/20 bg-[#0C1A2E] p-8 lg:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-[#2487D8]">Planos e acesso</p>
          <h2 className="mt-4 max-w-3xl text-4xl font-black tracking-tight">Teste de graça ou assine por Pix, sem fidelidade.</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {pricing.map(({ title, value, body, href, cta }) => (
              <article key={title} className="flex flex-col rounded-2xl border border-white/10 bg-[#071120]/75 p-5">
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#7DC8F5]">{title}</p>
                <h3 className="mt-3 text-2xl font-black text-[#F5A623]">{value}</h3>
                <p className="mb-5 mt-4 text-sm leading-6 text-[#D6D3C4]">{body}</p>
                <a className="mt-auto rounded-full border border-[#F5A623]/50 px-5 py-2.5 text-center text-sm font-bold text-[#F5A623] transition hover:bg-[#F5A623] hover:text-[#071120]" href={href}>{cta}</a>
              </article>
            ))}
          </div>
          <p className="mt-6 text-sm leading-6 text-[#D6D3C4]">
            Precisa de mais volume ou de várias marcas? Escreva para <a className="font-semibold text-[#F5A623] underline" href="mailto:contato@nutef.com">contato@nutef.com</a>.
          </p>
        </div>
      </section>

      <footer className="px-6 py-10 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-7xl border-t border-white/10 pt-8 text-sm text-[#D6D3C4]">
          <div className="mb-6">
            <p className="font-semibold text-[#ECEFF4]">NUCLEO DE TECNOLOGIAS FUTURAS LTDA (Nutef)</p>
            <p className="mt-1">CNPJ 61.348.590/0001-32</p>
            <p>Rua Pais Leme, 215, Conj 1713 — Pinheiros — São Paulo/SP — CEP 05424-150 — Brasil</p>
            <p>
              Telefone/WhatsApp: <a className="hover:text-[#F5A623]" href="https://wa.me/5511932473951">+55 11 93247-3951</a>
              {" · "}
              <a className="hover:text-[#F5A623]" href="mailto:apostileiros@nutef.com">apostileiros@nutef.com</a>
              {" · "}
              <a className="hover:text-[#F5A623]" href="https://nutef.com/">nutef.com</a>
            </p>
          </div>
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p>© {new Date().getFullYear()} Cortex · by Nutef</p>
          <nav className="flex items-center gap-6">
            <Link className="hover:text-[#F5A623]" href="/termos">Termos de Uso</Link>
            <Link className="hover:text-[#F5A623]" href="/privacidade">Política de Privacidade</Link>
          </nav>
        </div>
        </div>
      </footer>
    </main>
  );
}
