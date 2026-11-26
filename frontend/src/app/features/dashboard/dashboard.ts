import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ConfirmationService, MessageService } from 'primeng/api';

import { AuthService } from '../../core/auth/auth.service';
import { Permission } from '../../core/auth/permissions';
import { CompanyService } from '../../core/services/company.service';
import { ProjectService } from '../../core/services/project.service';
import { MyCompany, RoleCode } from '../../core/models/company.model';
import { ProjectBudget, ProjectListItem } from '../../core/models/project.model';
import { resolveApiError } from '../../core/http/api-error';
import { CompanyFormDialog } from '../companias/company-form-dialog/company-form-dialog';
import { CompanyUsersDialog } from '../companias/company-users-dialog/company-users-dialog';
import { PROJECT_STATUS, compactMoney, fullMoney, percent } from './dashboard.util';
import { ProjectPanel } from './project-panel/project-panel';

const ROLE_LABELS: Record<string, string> = {
  ADMINISTRADOR: 'Administrador',
  DIRECTOR: 'Director de proyectos',
  PRESUPUESTADOR: 'Presupuestador',
  AUDITOR: 'Auditor'
};

/** Presupuestos que se piden al abrir el dashboard (uno por proyecto). */
const MAX_BUDGETS = 20;

interface PortfolioRow {
  project: ProjectListItem;
  budget: ProjectBudget | null;
  used: number | null;
}

@Component({
  selector: 'app-dashboard',
  imports: [
    CardModule,
    ButtonModule,
    MessageModule,
    SelectModule,
    SkeletonModule,
    TableModule,
    TagModule,
    DatePipe,
    FormsModule,
    RouterLink,
    CompanyFormDialog,
    CompanyUsersDialog,
    ProjectPanel
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard {
  private readonly authService = inject(AuthService);
  private readonly companyService = inject(CompanyService);
  private readonly projectService = inject(ProjectService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);

  readonly currentUser = this.authService.currentUser;
  readonly roleCode = this.authService.roleCode;
  readonly canSeeProjects = this.authService.can(Permission.projectsRead);
  readonly canCreateProjects = this.authService.can(Permission.projectsCreate);

  readonly company = signal<MyCompany | null>(null);
  readonly loading = signal(false);
  readonly companyFormVisible = signal(false);
  readonly membersVisible = signal(false);
  readonly membersRole = signal<RoleCode>('PRESUPUESTADOR');

  readonly portfolio = signal<PortfolioRow[]>([]);
  readonly portfolioLoading = signal(false);
  readonly portfolioError = signal<string | null>(null);
  readonly selectedProjectId = signal<string | null>(null);

  readonly isDirector = computed(() => this.roleCode() === 'DIRECTOR');
  readonly isEstimator = computed(() => this.roleCode() === 'PRESUPUESTADOR');
  readonly isAuditor = computed(() => this.roleCode() === 'AUDITOR');
  readonly canLeaveCompany = computed(() => this.isEstimator() || this.isAuditor());

  readonly compact = compactMoney;
  readonly money = fullMoney;

  readonly selectedBudget = computed(
    () => this.portfolio().find((row) => row.project.projectId === this.selectedProjectId())?.budget ?? null
  );

  readonly projectOptions = computed(() =>
    this.portfolio().map((row) => ({ label: row.project.name, value: row.project.projectId }))
  );

  /** Métricas de la cartera, todas calculadas sobre los presupuestos que devolvió el servidor. */
  readonly kpis = computed(() => {
    const rows = this.portfolio();
    const budgets = rows.map((r) => r.budget).filter((b): b is ProjectBudget => b !== null);
    const priced = budgets.filter((b) => b.total !== null);
    const currencies = new Set(priced.map((b) => b.baseCurrency?.isoCode).filter((c): c is string => !!c));
    return {
      projects: rows.length,
      active: rows.filter((r) => r.project.status !== 'INHABILITADO' && r.project.status !== 'FINALIZADO').length,
      quoted: rows.filter((r) => r.project.status === 'COTIZADO' || r.project.status === 'FINALIZADO').length,
      total: priced.reduce((sum, b) => sum + (b.total ?? 0), 0),
      pricedCount: priced.length,
      currency: currencies.size === 1 ? [...currencies][0] : currencies.size > 1 ? 'varias divisas' : '',
      overBudget: budgets.filter((b) => b.isOverBudget).length,
      incomplete: budgets.filter((b) => !b.isComplete).length,
      pendingItems: budgets.reduce((sum, b) => sum + b.itemsWithoutApu + b.itemsWithoutPrice, 0)
    };
  });

  constructor() {
    this.reloadCompany();
    if (this.canSeeProjects) {
      this.loadPortfolio();
    }
  }

  roleLabel(): string {
    const roleCode = this.roleCode();
    return roleCode ? (ROLE_LABELS[roleCode] ?? roleCode) : '—';
  }

  companyTypeLabel(companyType: string | null): string {
    switch (companyType) {
      case 'PUBLICA':
        return 'Pública';
      case 'PRIVADA':
        return 'Privada';
      default:
        return '—';
    }
  }

  location(company: MyCompany): string {
    const parts = [company.municipalityName, company.departmentName, company.countryName].filter(
      (value): value is string => !!value
    );

    return parts.length > 0 ? parts.join(', ') : '—';
  }

  loadPortfolio(): void {
    this.portfolioLoading.set(true);
    this.portfolioError.set(null);
    this.projectService.list({ pageSize: 100 }).subscribe({
      next: (res) => {
        const projects = res.items.slice(0, MAX_BUDGETS);
        if (projects.length === 0) {
          this.portfolio.set([]);
          this.portfolioLoading.set(false);
          return;
        }
        forkJoin(
          projects.map((p) => this.projectService.getBudget(p.projectId).pipe(catchError(() => of(null))))
        ).subscribe((budgets) => {
          const rows = projects.map((project, i) => {
            const budget = budgets.at(i) ?? null;
            const used = budget?.total != null && budget.budgetLimit ? percent(budget.total, budget.budgetLimit) : null;
            return { project, budget, used };
          });
          this.portfolio.set(rows);
          // Proyecto en foco por defecto: el de mayor valor calculado.
          if (!rows.some((r) => r.project.projectId === this.selectedProjectId())) {
            const best = [...rows].sort((a, b) => (b.budget?.total ?? -1) - (a.budget?.total ?? -1)).at(0);
            this.selectedProjectId.set(best?.project.projectId ?? null);
          }
          this.portfolioLoading.set(false);
        });
      },
      error: (error: unknown) => {
        this.portfolioError.set(resolveApiError(error).message);
        this.portfolioLoading.set(false);
      }
    });
  }

  statusOf(row: PortfolioRow) {
    return PROJECT_STATUS[row.project.status];
  }

  selectProject(projectId: string): void {
    this.selectedProjectId.set(projectId);
  }

  usageLevel(used: number | null, overBudget: boolean | undefined): string {
    if (used === null) {
      return 'none';
    }
    return overBudget || used > 100 ? 'critical' : used >= 85 ? 'warning' : 'ok';
  }

  reloadCompany() {
    this.loading.set(true);
    this.companyService.getMyCompany().subscribe({
      next: (company) => {
        this.company.set(company);
        this.loading.set(false);
      },
      error: () => {
        this.company.set(null);
        this.loading.set(false);
      }
    });
  }

  openCompanyForm() {
    this.companyFormVisible.set(true);
  }

  onCompanySaved() {
    const hadCompany = this.company() !== null;
    this.reloadCompany();

    if (!hadCompany) {
      // El token vigente no incluye el claim `company_id`: hay que volver a iniciar sesión.
      this.messageService.add({
        severity: 'success',
        summary: 'Compañía creada',
        detail: 'Vuelve a iniciar sesión para operar con tu compañía.',
        life: 6000
      });

      setTimeout(() => this.authService.logout(), 1800);
    }
  }

  openMembers(roleCode: RoleCode) {
    this.membersRole.set(roleCode);
    this.membersVisible.set(true);
  }

  confirmLeaveCompany() {
    const message = this.isAuditor()
      ? 'ALERTA: El usuario perderá acceso a los proyectos y compañías a auditar, por favor confirme su salida'
      : 'ALERTA: Si usted sale de la compañía actual, dejará de participar en los proyectos que tiene vinculados actualmente';

    this.confirmationService.confirm({
      header: 'Salir de la compañía',
      message,
      acceptLabel: 'Sí, salir',
      rejectLabel: 'Cancelar',
      accept: () => this.leaveCompany()
    });
  }

  private leaveCompany() {
    this.companyService.leaveMyCompany().subscribe({
      next: (response) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Salida registrada',
          detail: `Se retiraron ${response.projectsDetached} participación(es) en proyectos. Vuelve a iniciar sesión.`,
          life: 6000
        });

        // El token vigente conserva el claim `company_id`: hay que autenticarse de nuevo.
        setTimeout(() => this.authService.logout(), 1500);
      },
      error: (error: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo salir de la compañía',
          detail: resolveApiError(error).message
        })
    });
  }
}
