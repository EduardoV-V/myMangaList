// Prazo de guarda das denúncias resolvidas (funções puras).
export const RESOLVED_RETENTION_DAYS = 30;
const DAY = 86400000;

/** Denúncia resolvida e já fora do prazo de 30 dias (`resolvedAtMs`: milissegundos). */
export const isExpiredReport = (report, now = Date.now()) =>
  report?.status === "resolved" && report.resolvedAtMs != null && now - report.resolvedAtMs >= RESOLVED_RETENTION_DAYS * DAY;

/** Dia em que a denúncia resolvida será apagada. */
export const reportPurgeDate = (resolvedAtMs) => new Date(resolvedAtMs + RESOLVED_RETENTION_DAYS * DAY);
