import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Termos de Uso — Cortex",
  description: "Termos de Uso do Cortex, ferramenta de criação e publicação de conteúdo da Nutef.",
};

const LAST_UPDATE = "30 de dezembro de 2026";
const PROVIDER = "NUCLEO DE TECNOLOGIAS FUTURAS LTDA (Nutef), CNPJ 61.348.590/0001-32";
const ADDRESS = "Rua Pais Leme, 215, Conj 1713, Pinheiros, São Paulo/SP, CEP 05424-150";
const CONTACT_EMAIL = "contato@nutef.com";

export default function TermosPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-[#071120] px-6 py-16 text-[#ECEFF4]">
      <Link href="/" className="text-sm font-semibold text-[#F5A623]">← Voltar</Link>
      <h1 className="mt-6 text-4xl font-black tracking-tight">Termos de Uso</h1>
      <p className="mt-2 text-sm text-[#D6D3C4]">Última atualização: {LAST_UPDATE}</p>

      <section className="mt-10 space-y-6 text-[15px] leading-7 text-[#D6D3C4]">
        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">1. Quem presta o serviço</h2>
          <p>
            O Cortex é fornecido por {PROVIDER}, com sede na {ADDRESS}. Atendimento: <strong>{CONTACT_EMAIL}</strong>. Ao criar uma conta ou usar o
            Cortex, você concorda com estes Termos. Se não concordar, não utilize o serviço.
          </p>
          <p className="mt-3">
            Para contratar, você precisa ter 18 anos ou mais. Quem cria a conta em nome de uma empresa declara ter poderes para isso.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">2. O serviço</h2>
          <p>
            O Cortex gera rascunhos de textos e imagens a partir das informações que você fornece, usando inteligência artificial,
            e permite publicar ou agendar nas redes sociais que você conectar. O resultado é um <strong>apoio</strong>: revise e
            aprove antes de publicar. Nada é publicado sem uma ação sua no painel.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">3. Conta e segurança</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>Informe dados verdadeiros e mantenha sua senha em sigilo. Avise-nos se suspeitar de uso indevido da conta.</li>
            <li>A conta pode ser criada pelo teste gratuito, pela assinatura paga ou por cadastro feito diretamente pela Nutef.</li>
            <li>Podemos suspender a conta que viole estes Termos ou coloque a plataforma em risco. Salvo urgência ou ordem legal, avisamos antes por e-mail e ouvimos você.</li>
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">4. Teste gratuito</h2>
          <p>
            O teste dura 14 dias, não exige pagamento e não vira assinatura sozinho. Nele você usa a sua própria chave de API de um
            provedor de IA, e o consumo dessa chave é cobrado pelo provedor, não pela Nutef. A chave fica criptografada e deixa de ser
            usada ao fim do teste ou quando você assina um plano.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">5. Planos, preço e pagamento</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>O preço e o volume de cada plano aparecem antes da contratação. O volume mensal é medido em tokens (a unidade de texto processada pela IA); a quantidade de pautas e pacotes informada é uma estimativa. O que não for usado no mês não acumula.</li>
            <li>O pagamento é por Pix, processado pelo Mercado Pago. Cada pagamento libera 30 dias de uso, contados da confirmação. O acesso é liberado automaticamente quando o Mercado Pago confirma o pagamento.</li>
            <li><strong>Não há débito automático.</strong> Perto do vencimento enviamos por e-mail um novo Pix. Se você não pagar, o acesso continua por mais 5 dias e depois a geração e a publicação são suspensas até a regularização. Seus dados não são apagados por isso.</li>
            <li>Mudança de preço ou de volume é avisada por e-mail com pelo menos 30 dias de antecedência e só vale para os períodos seguintes.</li>
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">6. Cancelamento, arrependimento e devolução</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li><strong>Cancelamento:</strong> a qualquer momento, no próprio painel e sem multa. O acesso continua até o fim do período já pago e nenhuma nova cobrança é gerada.</li>
            <li><strong>Arrependimento (art. 49 do Código de Defesa do Consumidor):</strong> em até 7 dias corridos da contratação, você pode desistir sem justificar e receber de volta todo o valor pago. Escreva para{" "}<strong>{CONTACT_EMAIL}</strong>. A devolução é feita pelo mesmo meio de pagamento e encerra o acesso.</li>
            <li><strong>Falha nossa:</strong> se o serviço pago ficar indisponível ou não funcionar como descrito, você pode pedir a correção, a compensação dos dias perdidos ou a devolução proporcional.</li>
            <li><strong>Exclusão da conta:</strong> disponível no painel (seção &quot;Excluir conta&quot;) ou pelo nosso contato, conforme a Política de Privacidade.</li>
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">7. Uso aceitável</h2>
          <p>É proibido usar o Cortex para:</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>conteúdo ilegal, enganoso, difamatório, discriminatório ou que viole direitos de terceiros;</li>
            <li>se passar por outra pessoa ou empresa, ou publicar em contas que você não tem autorização para administrar;</li>
            <li>envio de spam, burla de limites ou sobrecarga do sistema;</li>
            <li>tentar acessar dados de outros clientes ou explorar falhas de segurança.</li>
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">8. Conteúdo e inteligência artificial</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>O que você insere continua sendo seu. Entre você e a Nutef, o resultado gerado também é seu, e você pode usá-lo comercialmente. A lei pode não reconhecer direito autoral sobre conteúdo feito por IA.</li>
            <li>Você nos autoriza a processar esse conteúdo apenas para prestar o serviço.</li>
            <li>A IA pode errar ou criar informações falsas, e pode gerar resultado parecido para outras pessoas. Confira fatos, números, nomes e direitos de imagem antes de publicar. Quem decide publicar responde pela publicação.</li>
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">9. Redes sociais conectadas</h2>
          <p>
            A conexão é feita pelo login oficial de cada rede e pode ser desfeita a qualquer momento. O uso também segue as regras da
            própria rede, que pode mudar, limitar ou suspender a integração, recusar uma publicação ou exigir nova autorização. A
            disponibilidade de cada rede aparece no painel.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">10. Disponibilidade e responsabilidade</h2>
          <p>
            Trabalhamos para manter o Cortex no ar, mas pode haver interrupções para manutenção ou por falha de terceiros. Guarde uma
            cópia do conteúdo que for importante para você. A Nutef responde pelos danos que causar, na forma da lei, e não responde pelo
            conteúdo que você decidiu publicar nem por atos das redes sociais e provedores de fora do nosso controle. Não prometemos
            alcance, vendas ou outro resultado comercial.
          </p>
          <p className="mt-3">
            <strong>Nada nestes Termos afasta ou reduz direitos garantidos pelo Código de Defesa do Consumidor.</strong>
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">11. Privacidade</h2>
          <p>
            O tratamento de dados pessoais segue nossa{" "}
            <Link href="/privacidade" className="font-semibold text-[#F5A623]">Política de Privacidade</Link>.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">12. Mudanças e encerramento</h2>
          <p>
            Podemos atualizar estes Termos. Mudança relevante é avisada por e-mail com pelo menos 30 dias de antecedência; se não
            concordar, você pode cancelar. Se decidirmos encerrar o Cortex, avisaremos com a mesma antecedência e devolveremos o valor
            proporcional aos dias pagos e não usados.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#ECEFF4]">13. Lei e foro</h2>
          <p>
            Aplica-se a lei brasileira. Procure antes o nosso atendimento em <strong>{CONTACT_EMAIL}</strong>. O consumidor pode propor ação no foro do seu
            próprio domicílio. Nos demais casos, fica eleito o foro de São Paulo/SP.
          </p>
        </div>
      </section>

      <p className="mt-10 text-sm text-[#D6D3C4]">
        Veja também a <Link href="/privacidade" className="font-semibold text-[#F5A623]">Política de Privacidade</Link>.
      </p>
    </main>
  );
}
