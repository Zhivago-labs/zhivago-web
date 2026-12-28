import type { FaqItem } from "../FaqSection";

// Só o que o produto faz e as páginas de ajuda já confirmam hoje. Mudou cobrança ou permissão? Revise aqui.
export const BUSINESS_FAQ: FaqItem[] = [
  {
    q: "O que preciso para criar a conta da imobiliária?",
    a: "Nome do responsável, nome fantasia, e-mail e senha. O CRECI é opcional no cadastro e pode ser informado depois.",
  },
  {
    q: "Quanto custa?",
    a: "Criar a conta e publicar anúncios é gratuito. O Zhivago também não intermedia pagamentos entre você e o cliente: valores e condições são combinados entre as partes.",
  },
  {
    q: "Quem da equipe pode fazer o quê?",
    a: "Proprietário e administradores cuidam da equipe, da aprovação de anúncios e da vitrine. Gerentes acompanham todo o funil e distribuem a fila. Corretores cadastram imóveis e atendem as próprias oportunidades. Assistentes consultam o funil sem gerenciar.",
  },
  {
    q: "Os anúncios vão ao ar na hora?",
    a: "Não. O anúncio de uma imobiliária passa pela aprovação do proprietário ou de um administrador da própria equipe antes de aparecer na busca. Essa aprovação é diferente do selo de verificada, que é dado pela equipe Zhivago.",
  },
  {
    q: "O WhatsApp fica integrado ao CRM?",
    a: "O botão do anúncio abre a conversa no seu WhatsApp. Quando a pessoa está conectada, o clique fica registrado como intenção, sem contar como atendimento. As mensagens do WhatsApp não são importadas; as do chat do Zhivago ficam em Conversas.",
  },
  {
    q: "De onde vêm os contatos do funil?",
    a: "De conversas, propostas, pedidos de reserva e cliques no WhatsApp dos seus anúncios. A equipe também registra quem chegou por telefone, plantão ou indicação, e fichas de interesse e o formulário da vitrine entram em Contatos.",
  },
];
