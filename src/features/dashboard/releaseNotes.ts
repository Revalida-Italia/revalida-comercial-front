export const RELEASE_NOTES_VERSION = "2026-12-09-sprint-07-12";

const DISMISSED_VERSION_KEY = "sales-flow.release-notes.dismissed";

export type ReleaseNoteItem = {
  id: string;
  title: string;
  description: string;
};

export type ReleaseNoteSection = {
  id: string;
  title: string;
  items: ReleaseNoteItem[];
};

export const releaseNotes = {
  versionId: RELEASE_NOTES_VERSION,
  title: "Novidades da atualização — Sprint 07/12",
  subtitle: "Confira tudo o que entrou no Comercial nesta versão e nas entregas recentes.",
  sections: [
    {
      id: "sprint",
      title: "Sprint 07/12",
      items: [
        {
          id: "unified-dashboard",
          title: "Dashboard unificada",
          description: "Painel único reunindo indicadores, filtros, gráfico mensal e lista de vendas no mesmo lugar.",
        },
        {
          id: "period-filter",
          title: "Filtro de período",
          description: "Atalhos para Hoje, Últimos 7 dias, Últimos 30 dias, Este mês, Mês passado, Este ano e Personalizado, atualizando métricas, rótulos e lista de vendas.",
        },
        {
          id: "monthly-history",
          title: "Histórico mensal sempre visível",
          description: "O gráfico de clientes, bruto, líquido e custos fixos já abre carregado mês a mês por padrão, com opção de filtrar por vendedor.",
        },
        {
          id: "commission-pay",
          title: "Baixa e desmarcação de comissão",
          description: "Agora é possível marcar comissão como paga informando a data real do pagamento e desmarcar quando necessário.",
        },
        {
          id: "payment-count",
          title: "Contador de pagamentos e comissão histórica",
          description: "O painel conta todas as cobranças da venda corretamente e preserva a comissão efetiva nas vendas já gravadas, com validação na baixa manual.",
        },
        {
          id: "optional-phone",
          title: "Telefone opcional na edição",
          description: "Não é mais obrigatório preencher o telefone do cliente ao editar uma venda.",
        },
      ],
    },
    {
      id: "appmax",
      title: "Integração AppMax e ajustes recentes",
      items: [
        {
          id: "appmax",
          title: "Integração com AppMax",
          description: "Emissão de checkout AppMax conforme a modalidade e as parcelas da venda, exibição do checkout no contrato e conciliação automática dos pagamentos.",
        },
        {
          id: "sale-edit",
          title: "Edição de vendas mais segura",
          description: "Salvar alterações preserva datas de pagamento e comissões já pagas, sem multiplicar parcelas nem duplicar cobranças.",
        },
        {
          id: "asaas-duplicates",
          title: "Asaas bloqueado para novas vendas e filtro de duplicatas",
          description: "Novas cobranças Asaas desativadas na criação e edição de vendas, com o filtro Assinatura duplicada no painel e sem contar parcelas duplicadas em dobro como em atraso.",
        },
        {
          id: "visible-modules",
          title: "Módulos visíveis no catálogo da venda",
          description: "Ao criar uma venda, aparecem apenas os módulos marcados como visíveis no Comercial, com seus cursos organizados dentro.",
        },
      ],
    },
  ] satisfies ReleaseNoteSection[],
};

export function isReleaseDismissed(versionId: string): boolean {
  return window.localStorage.getItem(DISMISSED_VERSION_KEY) === versionId;
}

export function dismissRelease(versionId: string): void {
  window.localStorage.setItem(DISMISSED_VERSION_KEY, versionId);
}
