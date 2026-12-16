import { slugify } from "@/lib/format";

export type BoxOfficeGuide = {
  slug: string;
  name: string;
  website: string;
  transferType: string;
  summary: string;
  sellerSteps: string[];
  buyerSteps: string[];
  tips: string[];
};

export const BOX_OFFICE_GUIDES: BoxOfficeGuide[] = [
  {
    slug: "ingresse",
    name: "Ingresse",
    website: "https://www.ingresse.com",
    transferType: "Transferência nominal pelo app oficial",
    summary:
      "A Ingresse permite transferir a titularidade direto para o e-mail da conta do comprador. Depois de aceita, o QR Code antigo é invalidado na hora.",
    sellerSteps: [
      "Confirme no chat do pedido o e-mail exato que o comprador usa na Ingresse.",
      "Abra o app da Ingresse → Carteira → selecione o ingresso → toque em Transferir.",
      "Digite o e-mail do comprador e envie o convite de transferência.",
      "Tire um print da confirmação de envio e registre a entrega na página do pedido.",
    ],
    buyerSteps: [
      "Crie ou acesse sua conta na Ingresse com o mesmo e-mail informado no chat do pedido.",
      "Abra a aba Carteira / Notificações no app da Ingresse e aceite o ingresso recebido.",
      "Verifique evento, data, setor e se o ingresso aparece ativo no seu nome.",
      "Volte ao pedido no Zayora e clique em Confirmar recebimento.",
    ],
    tips: [
      "Não aceite prints estáticos de QR Code de eventos da Ingresse — o código no app é dinâmico.",
      "Nunca confirme o recebimento no Zayora antes de aceitar o ingresso dentro da sua própria conta.",
    ],
  },
  {
    slug: "ticketmaster",
    name: "Ticketmaster",
    website: "https://www.ticketmaster.com.br",
    transferType: "Ticket Transfer pelo app Quentro / Ticketmaster",
    summary:
      "Ingressos digitais da Ticketmaster Brasil usam o app Quentro com QR Code dinâmico e transferência oficial entre contas.",
    sellerSteps: [
      "Peça no chat do pedido o e-mail cadastrado pelo comprador no app Quentro / Ticketmaster.",
      "No app Quentro, abra o ingresso, toque em Transferir e informe o e-mail do comprador.",
      "Aguarde o status mudar para Aguardando aceitação / Transferido e anexe o comprovante na entrega.",
    ],
    buyerSteps: [
      "Instale o app Quentro e entre com o e-mail informado ao vendedor.",
      "Aceite a transferência recebida e confira setor, tipo (Inteira/Meia) e data do show.",
      "Com o ingresso visível no seu Quentro, confirme o recebimento no Zayora.",
    ],
    tips: [
      "Alguns shows liberam o botão de transferência apenas alguns dias antes do evento — cheque o prazo no pedido.",
      "Prints de tela do Quentro não funcionam na catraca.",
    ],
  },
  {
    slug: "sympla",
    name: "Sympla",
    website: "https://www.sympla.com.br",
    transferType: "Troca de titularidade no painel Meus Ingressos",
    summary:
      "Na Sympla, o comprador original pode alterar o titular do ingresso uma única vez ou enviar pelo painel oficial da conta.",
    sellerSteps: [
      "Solicite no chat do pedido o nome completo, CPF e e-mail do comprador.",
      "Acesse Meus Ingressos no site/app da Sympla → Trocar titularidade.",
      "Preencha os dados do comprador e conclua a troca (a Sympla gera um novo código em nome dele).",
      "Registre a entrega no Zayora anexando o comprovante de troca de titularidade.",
    ],
    buyerSteps: [
      "Confira seu e-mail e sua conta Sympla (criada com o mesmo endereço informado ao vendedor).",
      "Verifique se o ingresso consta em Meus Ingressos com seu nome e documento.",
      "Confirme o recebimento na página do pedido no Zayora.",
    ],
    tips: [
      "Prefira sempre a troca formal de titularidade em vez de receber apenas o PDF antigo.",
      "Fique atento ao prazo limite de troca definido pelo produtor do evento na Sympla.",
    ],
  },
  {
    slug: "shotgun",
    name: "Shotgun",
    website: "https://shotgun.live/pt-br",
    transferType: "Transferência instantânea entre contas Shotgun",
    summary:
      "Muito usada em festas eletrônicas e festivais, a Shotgun transfere o ingresso direto para a conta do comprador invalidando o anterior.",
    sellerSteps: [
      "Confirme o e-mail da conta Shotgun do comprador pelo chat do pedido.",
      "No app Shotgun → Ingressos → toque em Transferir para um amigo e informe o e-mail.",
      "Envie o print da transferência concluída ao registrar a entrega no Zayora.",
    ],
    buyerSteps: [
      "Abra o app Shotgun logado no mesmo e-mail e aceite a transferência.",
      "Confirme que o QR Code aparece na aba Ingressos da sua conta.",
      "Confirme o recebimento no Zayora para liberar ou manter o fluxo da custódia.",
    ],
    tips: [
      "O QR Code só é revelado perto do horário da festa, mas o ingresso já deve aparecer na sua carteira Shotgun imediatamente.",
    ],
  },
  {
    slug: "eventim",
    name: "Eventim",
    website: "https://www.eventim.com.br",
    transferType: "Eventim.Pass no aplicativo oficial",
    summary:
      "Em grandes shows, a Eventim utiliza o Eventim.Pass dentro do app oficial, com opção de encaminhar o ingresso para outro usuário.",
    sellerSteps: [
      "Abra o app da Eventim → Eventim.Pass → selecione o ingresso e toque em Encaminhar/Transferir.",
      "Copie o link oficial de transferência ou envie para o e-mail combinado no chat do pedido.",
      "Registre a entrega no pedido com o comprovante do encaminhamento.",
    ],
    buyerSteps: [
      "Tenha o app Eventim instalado e logado na sua conta pessoal.",
      "Abra o convite/transferência e valide que o Eventim.Pass passou para o seu dispositivo.",
      "Confirme o recebimento na página do pedido no Zayora.",
    ],
    tips: [
      "Verifique antes se o setor/modalidade exige comprovação de meia-entrada na portaria.",
    ],
  },
  {
    slug: "guiche-web",
    name: "Guichê Web",
    website: "https://www.guicheweb.com.br",
    transferType: "Transferência nominal de ingresso na conta Guichê Web",
    summary:
      "A Guichê Web permite nomear ou transferir o ingresso diretamente para outra conta cadastrada por e-mail/CPF.",
    sellerSteps: [
      "Peça no chat do pedido o e-mail e CPF da conta Guichê Web do comprador.",
      "Entre em Meus Pedidos na Guichê Web → selecione o ingresso → Transferir ingresso.",
      "Confirme o envio por e-mail e anexe o comprovante na entrega do pedido no Zayora.",
    ],
    buyerSteps: [
      "Crie conta na Guichê Web antes da transferência usando o mesmo CPF e e-mail.",
      "Aceite o ingresso no painel Meus Pedidos / app Guichê Web.",
      "Confira nome e setor no ingresso e confirme o recebimento no Zayora.",
    ],
    tips: [
      "Transfira apenas uma vez para o destinatário correto e mantenha toda conversa no chat do pedido.",
    ],
  },
];

export function findBoxOfficeGuide(nameOrSlug?: string | null): BoxOfficeGuide | null {
  if (!nameOrSlug) return null;
  const target = slugify(nameOrSlug);
  return (
    BOX_OFFICE_GUIDES.find(
      (guide) =>
        guide.slug === target ||
        slugify(guide.name) === target ||
        target.includes(guide.slug),
    ) ?? null
  );
}

const KNOWN_BOX_OFFICE_DOMAINS: [string, string][] = [
  ["sympla.com.br", "Sympla"],
  ["sympla.com", "Sympla"],
  ["ingresse.com", "Ingresse"],
  ["ticketmaster.com.br", "Ticketmaster"],
  ["ticketmaster.com", "Ticketmaster"],
  ["eventim.com.br", "Eventim"],
  ["eventim.com", "Eventim"],
  ["shotgun.live", "Shotgun"],
  ["ticket360.com.br", "Ticket360"],
  ["ticket360.com", "Ticket360"],
  ["futebolcard.com", "Futebol Card"],
  ["totalacesso.com", "Total Acesso"],
  ["blueticket.com.br", "Blueticket"],
  ["blueticket.com", "Blueticket"],
  ["zig.tickets", "Zig.tickets"],
  ["guicheweb.com.br", "Guichê Web"],
  ["guicheweb.com", "Guichê Web"],
  ["uhuu.com", "Uhuu"],
  ["bilheteriadigital.com", "Bilheteria Digital"],
];

/** Detecta o nome da bilheteria a partir de uma URL oficial (seguro para client e server). */
export function detectBoxOfficeNameFromUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase();
    for (const [domain, label] of KNOWN_BOX_OFFICE_DOMAINS) {
      if (host === domain || host.endsWith(`.${domain}`)) {
        return label;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export type BoxOfficeVaultPolicy =
  | {
      supported: true;
      kind: "LINK";
      boxOfficeSlug: string;
      boxOfficeName: string;
      allowedDomains: string[];
      examplePlaceholder: string;
      instructions: string;
    }
  | {
      supported: true;
      kind: "FILE";
      boxOfficeSlug: string;
      boxOfficeName: string;
      instructions: string;
    }
  | {
      supported: false;
      alternativeMethodHint?: string;
    };

/**
 * Define quais bilheterias suportam o Cofre Automático de Entrega Instantânea.
 *
 * - Shotgun, Eventim e Guichê Web geram link único de transferência sem exigir
 *   previamente o e-mail/CPF do comprador (kind = "LINK" em TRANSFERENCIA).
 * - Sympla e Blueticket suportam depósito antecipado do arquivo oficial quando
 *   o vendedor opta por entrega via PDF (kind = "FILE" em PDF).
 * - Todas as demais bilheterias (Ticketmaster/Quentro, Ingresse, Total Acesso,
 *   Zig.tickets, Uhuu, Ticket360, Bilheteria Digital, Futebol Card) permanecem
 *   com o fluxo tradicional de envio pelo vendedor após a venda.
 */
export function getVaultPolicyForEvent(
  boxOffice: string | null | undefined,
  deliveryMethod: string,
): BoxOfficeVaultPolicy {
  if (!boxOffice) return { supported: false };
  const slug = slugify(boxOffice);

  if (slug === "shotgun" || slug.includes("shotgun")) {
    if (deliveryMethod === "TRANSFERENCIA") {
      return {
        supported: true,
        kind: "LINK",
        boxOfficeSlug: "shotgun",
        boxOfficeName: "Shotgun",
        allowedDomains: ["shotgun.live"],
        examplePlaceholder: "https://shotgun.live/pt-br/...",
        instructions:
          "No app Shotgun, abra o ingresso → Enviar de presente → copie o link único gerado e cole abaixo.",
      };
    }
    return {
      supported: false,
      alternativeMethodHint:
        "Para ativar o Cofre Automático na Shotgun, mantenha a forma de entrega em “Transferência na plataforma oficial”.",
    };
  }

  if (slug === "eventim" || slug.includes("eventim")) {
    if (deliveryMethod === "TRANSFERENCIA") {
      return {
        supported: true,
        kind: "LINK",
        boxOfficeSlug: "eventim",
        boxOfficeName: "Eventim",
        allowedDomains: ["eventim.com.br", "eventim.com"],
        examplePlaceholder: "https://www.eventim.com.br/...",
        instructions:
          "No app Eventim, abra Meus Ingressos (EVENTIM.Pass) → Transferir Ingresso → copie o link exclusivo gerado e cole abaixo.",
      };
    }
    return {
      supported: false,
      alternativeMethodHint:
        "Para ativar o Cofre Automático na Eventim (EVENTIM.Pass), selecione “Transferência na plataforma oficial”.",
    };
  }

  if (slug === "guiche-web" || slug.includes("guicheweb") || slug.includes("guiche-web")) {
    if (deliveryMethod === "TRANSFERENCIA") {
      return {
        supported: true,
        kind: "LINK",
        boxOfficeSlug: "guiche-web",
        boxOfficeName: "Guichê Web",
        allowedDomains: ["guicheweb.com.br", "guicheweb.com"],
        examplePlaceholder: "https://www.guicheweb.com.br/...",
        instructions:
          "Acesse Meus Pedidos na Guichê Web → Transferir Ingresso → copie o link exclusivo gerado e cole abaixo.",
      };
    }
    return {
      supported: false,
      alternativeMethodHint:
        "Para ativar o Cofre Automático na Guichê Web, selecione “Transferência na plataforma oficial”.",
    };
  }

  if (slug === "sympla" || slug.includes("sympla")) {
    if (deliveryMethod === "PDF") {
      return {
        supported: true,
        kind: "FILE",
        boxOfficeSlug: "sympla",
        boxOfficeName: "Sympla",
        instructions:
          "Anexe o PDF ou QR Code oficial do ingresso da Sympla. O arquivo fica trancado no cofre privado e é entregue automaticamente assim que o pagamento for confirmado.",
      };
    }
    return {
      supported: false,
      alternativeMethodHint:
        "Na Sympla, a troca nominal ocorre após a venda; caso seu ingresso permita envio direto do arquivo, escolha “Envio de PDF / QR Code” para habilitar o Cofre Automático.",
    };
  }

  if (slug === "blueticket" || slug.includes("blueticket")) {
    if (deliveryMethod === "PDF") {
      return {
        supported: true,
        kind: "FILE",
        boxOfficeSlug: "blueticket",
        boxOfficeName: "Blueticket",
        instructions:
          "Anexe o PDF ou QR Code oficial do ingresso da Blueticket. O arquivo fica trancado no cofre privado e é entregue automaticamente assim que o pagamento for confirmado.",
      };
    }
    return {
      supported: false,
      alternativeMethodHint:
        "Na Blueticket, caso prefira entrega imediata do e-ticket sem ação manual após a venda, escolha “Envio de PDF / QR Code” para habilitar o Cofre Automático.",
    };
  }

  return { supported: false };
}
