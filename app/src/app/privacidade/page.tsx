import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de Privacidade — Cortex",
  description: "Como o Cortex (Nutef) coleta, usa e protege dados pessoais, em conformidade com a LGPD.",
};

const LAST_UPDATE = "30 de dezembro de 2026";
const CONTROLLER = "NUCLEO DE TECNOLOGIAS FUTURAS LTDA (Nutef), CNPJ 61.348.590/0001-32";
const CONTACT_EMAIL = "contato@nutef.com";

export default function PrivacidadePage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-[#071120] px-6 py-16 text-[#ECEFF4]">
      <Link href="/" className="text-sm font-semibold text-[#F5A623]">← Voltar</Link>
      <h1 className="mt-6 text-4xl font-black tracking-tight">Política de Privacidade</h1>
      <p className="mt-2 text-sm text-[#D6D3C4]">Última atualização: {LAST_UPDATE}</p>

      <section className="prose-invert mt-10 space-y-6 text-[15px] leading-7 text-[#D6D3C4]">
        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">1. Quem é o controlador</h2>
          <p>
            O controlador dos dados é {CONTROLLER} (&quot;Cortex&quot;, &quot;nós&quot;). Para qualquer questão sobre
            privacidade ou exercício de direitos, fale com nosso encarregado em <strong>{CONTACT_EMAIL}</strong>.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">2. Quais dados coletamos</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li><strong>Cadastro:</strong> nome, e-mail e senha (armazenada apenas como hash, nunca em texto puro).</li>
            <li><strong>Pagamento:</strong> para emitir o Pix, enviamos nome, e-mail e, se você informar, CPF/CNPJ ao Mercado Pago. Guardamos o registro da cobrança. Não coletamos dados de cartão.</li>
            <li><strong>Conteúdo de uso:</strong> perfil de voz da marca, briefings, temas, contexto e pacotes gerados.</li>
            <li><strong>Chave de API própria (teste):</strong> se você usa o teste de 14 dias, sua chave de API fica armazenada apenas criptografada (AES-256-GCM) e expira automaticamente.</li>
            <li><strong>Redes sociais conectadas:</strong> identificação e nome da conta e a autorização de acesso (criptografada), além do texto, da imagem e do resultado de cada publicação feita pelo Cortex. Usamos esses dados só para mostrar a conta conectada, publicar o que você aprovar e registrar o resultado.</li>
            <li><strong>Aprovação por link:</strong> quando atendemos você com a pauta de publicações, guardamos o nome de quem aprovou ou pediu ajuste, o comentário, a data e a identificação do conteúdo avaliado, para comprovar a decisão.</li>
            <li><strong>Operacionais:</strong> registros de uso, custo estimado, tokens, logs técnicos e endereço IP em eventos de segurança (ex.: limite de login).</li>
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">3. Para que usamos</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>Operar a conta, autenticar o acesso e isolar dados por organização (tenant).</li>
            <li>Gerar os pacotes de conteúdo solicitados.</li>
            <li>Controlar consumo, custo e limites de plano.</li>
            <li>Garantir segurança, prevenir abuso e cumprir obrigações legais.</li>
          </ul>
          <p>Base legal (LGPD): execução de contrato, legítimo interesse na segurança e cumprimento de obrigação legal.</p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">4. Compartilhamento e subprocessadores</h2>
          <p>
            Para gerar conteúdo, o texto do seu briefing e o perfil de voz da marca são enviados a um
            <strong> provedor de modelo de linguagem (IA)</strong> usado pelo Cortex (ou, no teste de 14 dias, ao
            provedor da sua própria chave de API). O provedor trata
            esses dados conforme os próprios termos, por isso não inclua no briefing dados pessoais sensíveis ou sigilosos.
            Cobranças Pix são processadas pelo <strong>Mercado Pago</strong> e e-mails transacionais são
            entregues por um relay SMTP contratado. O conteúdo que você manda publicar é enviado ao <strong>LinkedIn</strong> ou ao <strong>Instagram (Meta)</strong>, conforme a rede escolhida. Os servidores do Cortex e parte desses provedores ficam fora do Brasil, o que envolve transferência internacional de dados. Não vendemos dados pessoais. Não usamos seu conteúdo para treinar
            modelos próprios.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">5. Retenção</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>Sessões de login expiram em 14 dias e são removidas do banco após expirar.</li>
            <li>Registros de e-mails transacionais são apagados após 90 dias.</li>
            <li>Cópias de segurança do banco, quando feitas, ficam guardadas por tempo limitado e com acesso restrito.</li>
            <li>Autorizações de redes sociais são apagadas quando você desconecta a conta.</li>
            <li>Conteúdo e cadastro são mantidos enquanto a conta existir; após exclusão, removemos ou anonimizamos os dados, salvo obrigação legal de retenção (ex.: registros fiscais de pagamento, que permanecem no provedor de pagamento).</li>
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">6. Seus direitos (LGPD)</h2>
          <p>
            Você pode solicitar acesso, correção, portabilidade, anonimização ou exclusão dos seus dados, e revogar
            consentimentos, escrevendo para <strong>{CONTACT_EMAIL}</strong>. Responderemos nos prazos da LGPD. A{" "}
            <strong>exclusão da conta</strong> também está disponível de forma autônoma no próprio console (seção
            &quot;Excluir conta&quot;), removendo o cadastro e os dados da organização.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">7. Segurança</h2>
          <p>
            Adotamos medidas como senhas com hash, sessões com token protegido, segredos isolados, e limite de tentativas
            de login. Nenhum sistema é 100% imune; comunicaremos incidentes relevantes conforme a lei.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">8. Alterações</h2>
          <p>Podemos atualizar esta política. Mudanças relevantes serão comunicadas pelos canais da conta.</p>
        </div>
      </section>

      <p className="mt-10 text-sm text-[#D6D3C4]">
        Veja também os <Link href="/termos" className="font-semibold text-[#F5A623]">Termos de Uso</Link>.
      </p>
    </main>
  );
}
