import { ProjectStatus } from '../../core/models/project.model';

type TagSeverity = 'success' | 'info' | 'warn' | 'danger' | 'secondary';

/** Etiqueta y severidad de PrimeNG por estado de proyecto. */
export const PROJECT_STATUS: Record<ProjectStatus, { label: string; severity: TagSeverity }> = {
  POR_COTIZAR: { label: 'Por cotizar', severity: 'info' },
  FALTA_INFORMACION: { label: 'Falta información', severity: 'warn' },
  COTIZADO: { label: 'Cotizado', severity: 'success' },
  FINALIZADO: { label: 'Finalizado', severity: 'secondary' },
  INHABILITADO: { label: 'Inhabilitado', severity: 'danger' }
};

const COMPACT = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });
const FULL = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** Valor de ficha: compacto (134 M) para cifras grandes; «—» si el servidor no pudo calcularlo. */
export function compactMoney(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return '—';
  }
  return Math.abs(value) >= 100_000 ? COMPACT.format(value) : FULL.format(value);
}

export function fullMoney(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : FULL.format(value);
}

export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}

/** Fila de barra horizontal: nombre, valor, ancho relativo al mayor y participación en el total. */
export interface BarRow {
  key: string;
  label: string;
  value: number;
  width: number;
  share: number;
}

/** Ordena de mayor a menor y descarta lo que no tiene valor calculado. */
export function toBars(items: { key: string; label: string; value: number | null }[]): BarRow[] {
  const known = items.filter((i): i is { key: string; label: string; value: number } => i.value !== null && i.value > 0);
  const max = Math.max(0, ...known.map((i) => i.value));
  const total = known.reduce((sum, i) => sum + i.value, 0);
  return known
    .sort((a, b) => b.value - a.value)
    .map((i) => ({ ...i, width: max > 0 ? (i.value / max) * 100 : 0, share: percent(i.value, total) }));
}
