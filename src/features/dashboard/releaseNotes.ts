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
  subtitle: "Confira o que mudou no Comercial nesta versão e nos ajustes recentes.",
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
          description: "Atalhos para Hoje, Este mês, Mês passado e Personalizado, atualizando métricas, rótulos e lista de vendas de acordo com o intervalo escolhido.",
        },
        {
          id: "monthly-history",
          title: "Histórico mensal sempre visível",
          description: "O gráfico de clientes, bruto, líquido e custos fixos já abre carregado mês a mês por padrão, com opção de filtrar por vendedor.",
        },
      ],
    },
    {
      id: "recent",
      title: "Ajustes recentes",
      items: [
        {
          id: "commissions",
          title: "Comissões e indicadores mais precisos",
          description: "Correção no cálculo de comissão pendente e nos rótulos explicativos de cada métrica conforme o período.",
        },
        {
          id: "sale-edit",
          title: "Edição de vendas mais segura",
          description: "Salvar alterações preserva datas de pagamento e comissões já pagas, sem duplicar cobranças.",
        },
        {
          id: "payment-date",
          title: "Data real no pagamento de parcela",
          description: "Ao marcar uma parcela como paga, agora é possível informar a data em que o pagamento realmente aconteceu.",
        },
        {
          id: "optional-phone",
          title: "Telefone opcional na edição",
          description: "Não é mais obrigatório preencher o telefone do cliente ao editar uma venda.",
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
