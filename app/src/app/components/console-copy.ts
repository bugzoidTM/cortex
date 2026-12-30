// Textos e helpers compartilhados entre o card de acesso (landing) e o painel (/painel).
// Linguagem do usuário — nada de "tenant"/"job"/"artifact".

export const API_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  invalid_input: "Dados inválidos — confira os campos preenchidos.",
  rate_limited: "Muitas tentativas em sequência. Aguarde alguns minutos e tente de novo.",
  auth_required: "Sua sessão expirou. Entre novamente.",
  quota_exceeded: "O limite mensal de conteúdo do seu plano acabou. Ele renova no próximo mês ou com upgrade de plano.",
  job_input_token_limit_exceeded: "O briefing está longo demais para uma geração. Resuma o contexto e tente de novo.",
  monthly_quota_exceeded: "O limite mensal de conteúdo do seu plano acabou.",
  billing_blocked: "Sua assinatura está pendente ou vencida. Regularize o pagamento para continuar gerando.",
  trial_requires_byok: "No teste de 14 dias, cadastre sua chave de API (em Conta) para gerar conteúdo.",
  trial_expired: "Seu teste de 14 dias terminou. Assine um plano para continuar usando o Cortex.",
  email_already_registered: "Este e-mail já tem conta. Entre ou use \"Esqueci minha senha\".",
  email_or_company_already_exists: "Este e-mail já tem conta. Para assinar com ele, use a senha dessa conta ou redefina em \"Esqueci minha senha\".",
  tenant_already_subscribed: "Esta conta já tem assinatura ativa. Escreva para contato@nutef.com para mudar de plano.",
  no_active_subscription: "Não há assinatura ativa nesta conta.",
  invalid_tax_id: "Este CPF ou CNPJ não é válido. Confira os números ou deixe o campo em branco.",
  payment_data_rejected: "Os dados não foram aceitos para gerar o Pix. Confira nome, e-mail e CPF/CNPJ.",
  payment_unavailable: "Não conseguimos gerar o Pix agora e nada foi cobrado. Tente de novo em alguns minutos.",
  base_url_not_allowed: "Use o endereço público do seu provedor de IA, começando com https:// (ex.: https://api.openai.com/v1).",
  payment_not_configured: "Pagamentos indisponíveis no momento. Tente novamente em instantes.",
  not_connected: "Conecte a rede social antes de publicar.",
  connection_expired: "Sua conexão expirou — reconecte para publicar.",
  invalid_platform: "Rede social inválida.",
  instagram_requer_imagem: "O Instagram exige uma imagem na publicação.",
  instagram_legenda_longa: "A legenda do Instagram vai até 2200 caracteres.",
  instagram_formato_invalido: "O Instagram aceita imagem só em JPEG.",
  image_gen_not_configured: "Geração de imagem indisponível nesta instância.",
  image_gen_failed: "Não foi possível gerar a imagem agora. Tente de novo.",
  image_gen_sem_descricao: "Escreva o texto do post ou descreva a imagem antes de gerar.",
  superuser_required: "Só a equipe da Nutef pode fazer isso.",
  conta_nao_encontrada: "Esta conta não está mais disponível para você.",
  has_managed_clients: "Esta conta atende clientes. Transfira ou encerre esses clientes antes de excluí-la.",
  cliente_deve_conectar: "Quem conecta a rede é o próprio cliente. Gere o link de conexão e envie a ele.",
  linkedin_not_configured: "A conexão com o LinkedIn está indisponível agora.",
  sem_perfil: "Complete o perfil profissional antes de criar a pauta.",
  cliente_deve_aprovar: "Quem aprova é o próprio cliente, pelo link enviado a ele.",
  data_invalida: "Escolha uma data de início válida.",
  data_passada: "Esta data já passou. Escolha outra.",
  data_distante: "Escolha um início dentro dos próximos 60 dias.",
  pauta_sobreposta: "Já existe uma pauta nesse período. Comece a próxima depois do último post dela.",
  post_nao_encontrado: "Este post não existe mais. Atualize a página.",
  post_mudou: "O post mudou desde que você abriu. Atualize a página e confira de novo.",
  post_em_producao: "O post ainda está sendo escrito ou revisado. Aguarde um instante.",
  ja_publicado: "Este post já foi publicado e não pode mais ser alterado aqui.",
  texto_vazio: "O texto não pode ficar vazio.",
  texto_longo: "O texto passou do tamanho aceito pela rede. Encurte e salve de novo.",
  justificativa_curta: "Escreva por que o trecho está correto (pelo menos 10 letras).",
  regra_fixa: "Este trecho é vedado pelas regras de publicidade da profissão. Corrija o texto para continuar.",
  regra_publicidade: "O texto tem um trecho vedado pelas regras de publicidade da profissão. Corrija antes de publicar.",
  nada_para_enviar: "Nenhum post está pronto para o cliente ver.",
  logo_formato: "Envie o logo em PNG, JPEG ou WebP.",
  image_too_large: "A imagem é grande demais.",
  link_invalido: "Este link venceu ou foi substituído. Peça um novo a quem enviou.",
};

export const GENERATION_STATUS_LABELS: Record<string, string> = {
  PENDING: "Na fila",
  PROCESSING: "Gerando",
  COMPLETED: "Pronto",
  FAILED: "Falhou",
  CANCELLED: "Cancelado",
};

export const SUBSCRIPTION_STATUS_LABELS: Record<string, string> = {
  PENDING: "Aguardando pagamento",
  ACTIVE: "Ativa",
  PAST_DUE: "Vencida",
  CANCELED: "Cancelada",
  INCOMPLETE: "Incompleta",
};

export const PUBLICATION_STATUS_LABELS: Record<string, string> = {
  PENDING: "Na fila",
  PUBLISHING: "Publicando",
  PUBLISHED: "Publicado",
  FAILED: "Falhou",
  CANCELLED: "Cancelado",
};

export const SOCIAL_QUERY_MESSAGES: Record<string, string> = {
  linkedin_conectado: "LinkedIn conectado com sucesso.",
  linkedin_erro: "Não foi possível conectar o LinkedIn. Tente novamente.",
  linkedin_negado: "Conexão com o LinkedIn cancelada.",
  instagram_conectado: "Instagram conectado com sucesso.",
  instagram_erro: "Não foi possível conectar o Instagram. Tente novamente.",
  instagram_negado: "Conexão com o Instagram cancelada.",
};

const PUBLICATION_ERROR_MESSAGES: Record<string, string> = {
  conexao_expirada_reconecte: "a conexão expirou — reconecte para publicar",
  permissao_negada: "a rede social recusou a permissão de publicação",
  permissao_negada_linkedin: "o LinkedIn recusou a permissão de publicação",
  instagram_sem_imagem: "a publicação do Instagram ficou sem imagem",
  worker_interrompido_sem_tentativas: "o processamento foi interrompido",
  worker_interrompido_reprocessando: "o processamento foi retomado",
};

export function publicationError(error?: string | null) {
  if (!error) return "erro não informado";
  return PUBLICATION_ERROR_MESSAGES[error] ?? error;
}

export function friendlyApiError(payload: { error?: string } | null, httpStatus: number, fallback: string) {
  const slug = payload?.error;
  if (slug && API_ERROR_MESSAGES[slug]) {
    return API_ERROR_MESSAGES[slug];
  }
  if (httpStatus === 429) {
    return API_ERROR_MESSAGES.rate_limited;
  }
  return `${fallback} (erro ${slug ?? httpStatus}).`;
}

export function friendlyGenerationError(error?: string | null) {
  if (!error) return "erro não informado";
  if (error.includes("http_401") || error.includes("http_403")) return "a chave de API foi recusada pelo provedor — confira a chave cadastrada";
  if (error.includes("exception")) return "não foi possível falar com o provedor de IA — confira o endereço da API";
  if (error.includes("timeout")) return "a IA demorou demais para responder";
  if (error.includes("empty_openai_compatible")) return "a IA devolveu uma resposta vazia";
  if (error.startsWith("openai_compatible_http_")) return `a IA respondeu com erro (${error.replace("openai_compatible_http_", "HTTP ")})`;
  if (error.startsWith("worker_interrompido")) return "o processamento foi interrompido no meio";
  return error;
}

// Extrai a seção "Post LinkedIn" do pacote em Markdown para pré-preencher o editor.
export function extractLinkedInSection(markdown: string): string {
  const lines = markdown.split("\n");
  const start = lines.findIndex((l) => /^#{1,3}\s+.*linkedin/i.test(l));
  if (start === -1) return markdown.trim();
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^#{1,3}\s+/.test(l));
  const body = (end === -1 ? rest : rest.slice(0, end)).join("\n").trim();
  return body || markdown.trim();
}
