import type { projectsEn } from "./projects-en";

/** A página de projetos: busca, filtros, ordenação, cartões ou tabela, uma página por vez. */
export const projectsPtBR: Record<keyof typeof projectsEn, string> = {
  "projects.search": "Buscar nome, chave ou descrição",
  "projects.filter.label": "Gate",
  "projects.filter.all": "Todos",
  "projects.filter.failing": "Falhando",
  "projects.filter.passing": "Passando",
  "projects.filter.no_runs": "Não verificados",
  "projects.sort.label": "Ordenar por",
  "projects.sort.name": "Nome",
  "projects.sort.activity": "Última execução",
  "projects.sort.pending": "Mais pendentes",
  "projects.sort.coverage": "Menos cobertos",
  "projects.view.label": "Mostrar como",
  "projects.view.cards": "Cartões",
  "projects.view.table": "Tabela",
  "projects.none": "Nenhum projeto com essa busca e esse filtro.",
  "projects.clear": "Limpar busca e filtro",
  "projects.col.project": "Projeto",
  "projects.col.gate": "Gate",
  "projects.col.failed": "Reprovados",
  "projects.col.coverage": "Cobertura",
  "projects.empty.requirements": "Nenhum requisito ainda",
  "pager.size": "Por página",
};
