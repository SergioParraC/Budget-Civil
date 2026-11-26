import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';

import { AuthService } from '../../../core/auth/auth.service';
import { Permission } from '../../../core/auth/permissions';
import { ResourceUsageReport } from '../../../core/models/apu.model';
import { Project, ProjectBudget, ProjectMemberItem } from '../../../core/models/project.model';
import { WbsNode } from '../../../core/models/wbs.model';
import { ApuService } from '../../../core/services/apu.service';
import { ProjectService } from '../../../core/services/project.service';
import { ResourceService } from '../../../core/services/resource.service';
import { WbsService } from '../../../core/services/wbs.service';
import { BarRow, PROJECT_STATUS, compactMoney, fullMoney, percent, toBars } from '../dashboard.util';

const SIGNING_LABELS: Record<string, string> = {
  SIN_FIRMA: 'Sin firma',
  UNICA_POR_PRESUPUESTADOR_ASIGNADO: 'Única por presupuestador',
  INDEPENDIENTE_POR_PROFESIONAL_RESPONSABLE: 'Independiente por profesional'
};

interface QuotationCounts {
  quoted: number;
  pending: number;
  missing: number;
}

/** Ficha del proyecto seleccionado: valor contra tope, composición, capítulos, insumos, cotización y equipo. */
@Component({
  selector: 'app-project-panel',
  imports: [RouterLink, ButtonModule, SkeletonModule, TagModule, TooltipModule],
  templateUrl: './project-panel.html',
  styleUrl: './project-panel.scss'
})
export class ProjectPanel {
  private readonly authService = inject(AuthService);
  private readonly projectService = inject(ProjectService);
  private readonly wbsService = inject(WbsService);
  private readonly apuService = inject(ApuService);
  private readonly resourceService = inject(ResourceService);

  readonly projectId = input.required<string>();
  readonly budget = input<ProjectBudget | null>(null);

  readonly canWbs = this.authService.can(Permission.wbsRead);
  readonly canResources = this.authService.can(Permission.resourcesRead);

  readonly loading = signal(true);
  readonly project = signal<Project | null>(null);
  readonly chapters = signal<BarRow[]>([]);
  readonly usage = signal<ResourceUsageReport | null>(null);
  readonly quotation = signal<QuotationCounts | null>(null);
  readonly members = signal<ProjectMemberItem[]>([]);

  readonly money = fullMoney;
  readonly compact = compactMoney;

  readonly statusInfo = computed(() => {
    const status = this.project()?.status;
    return status ? PROJECT_STATUS[status] : null;
  });
  readonly signingLabel = computed(() => SIGNING_LABELS[this.project()?.signatureMode ?? ''] ?? '—');
  readonly currency = computed(() => this.budget()?.baseCurrency?.isoCode ?? '');

  /** Medidor del total contra el tope: el relleno cambia de color por severidad. */
  readonly meter = computed(() => {
    const b = this.budget();
    if (!b || b.total === null || !b.budgetLimit) {
      return null;
    }
    const used = percent(b.total, b.budgetLimit);
    const level = b.isOverBudget || used > 100 ? 'critical' : used >= 85 ? 'warning' : 'ok';
    return { used, width: Math.min(used, 100), level };
  });

  readonly costBreakdown = computed(() => {
    const b = this.budget();
    if (!b) {
      return [];
    }
    const aiu = b.indirectCosts;
    return [
      { label: 'Costo directo', value: b.directCost, percent: null as number | null },
      { label: 'Administración', value: aiu.administration.amount, percent: aiu.administration.percent },
      { label: 'Imprevistos', value: aiu.unforeseen.amount, percent: aiu.unforeseen.percent },
      { label: 'Utilidad', value: aiu.profit.amount, percent: aiu.profit.percent }
    ];
  });

  readonly usageBars = computed(() =>
    toBars((this.usage()?.resources ?? []).map((g) => ({ key: g.resourceType, label: g.resourceTypeName, value: g.subtotal })))
  );
  readonly usageMissing = computed(() =>
    (this.usage()?.resources ?? []).filter((g) => g.subtotal === null).map((g) => g.resourceTypeName)
  );

  readonly quotationSegments = computed(() => {
    const q = this.quotation();
    if (!q) {
      return [];
    }
    const total = q.quoted + q.pending + q.missing;
    return [
      { key: 'good', label: 'Cotizados', icon: 'pi pi-check-circle', value: q.quoted },
      { key: 'warning', label: 'Por cotizar', icon: 'pi pi-clock', value: q.pending },
      { key: 'critical', label: 'Falta información', icon: 'pi pi-exclamation-triangle', value: q.missing }
    ].map((s) => ({ ...s, share: percent(s.value, total) }));
  });
  readonly quotationTotal = computed(() => this.quotationSegments().reduce((sum, s) => sum + s.value, 0));
  readonly quotationAria = computed(() =>
    this.quotationSegments()
      .map((s) => `${s.label}: ${s.value}`)
      .join(', ')
  );

  constructor() {
    effect(() => {
      const id = this.projectId();
      untracked(() => this.load(id));
    });
  }

  initials(member: ProjectMemberItem): string {
    return `${member.firstName.charAt(0)}${member.lastName.charAt(0)}`.toUpperCase();
  }

  private load(projectId: string): void {
    this.loading.set(true);
    const count = (status: string) =>
      this.resourceService
        .list(projectId, { quotationStatus: status, page: 1, pageSize: 10 })
        .pipe(map((r) => r.totalItems));

    forkJoin({
      project: this.projectService.getById(projectId).pipe(catchError(() => of(null))),
      tree: this.canWbs ? this.wbsService.getTree(projectId).pipe(catchError(() => of(null))) : of(null),
      usage: this.canResources ? this.apuService.resourceUsage(projectId).pipe(catchError(() => of(null))) : of(null),
      members: this.projectService.listMembers(projectId).pipe(catchError(() => of(null))),
      quotation: this.canResources
        ? forkJoin({ quoted: count('COTIZADO'), pending: count('POR_COTIZAR'), missing: count('FALTA_INFORMACION') }).pipe(
            catchError(() => of(null))
          )
        : of(null)
    }).subscribe((data) => {
      // Se descarta la respuesta si el usuario ya eligió otro proyecto.
      if (projectId !== this.projectId()) {
        return;
      }
      this.project.set(data.project);
      this.chapters.set(this.chapterBars(data.tree?.nodes ?? []));
      this.usage.set(data.usage);
      this.members.set((data.members?.items ?? []).filter((m) => m.accountEnabled));
      this.quotation.set(data.quotation);
      this.loading.set(false);
    });
  }

  private chapterBars(nodes: WbsNode[]): BarRow[] {
    return toBars(
      nodes.map((n) => ({
        key: n.id,
        label: n.nodeType === 'CHAPTER' ? `${n.code} ${n.name ?? ''}` : `${n.code} ${n.apu?.description ?? ''}`,
        value: n.directCost
      }))
    );
  }
}
