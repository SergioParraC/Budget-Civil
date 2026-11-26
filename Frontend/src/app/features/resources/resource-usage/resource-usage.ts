import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MessageModule } from 'primeng/message';
import { TableModule } from 'primeng/table';

import { resolveApiError } from '../../../core/http/api-error';
import { ResourceUsageReport } from '../../../core/models/apu.model';
import { ApuService } from '../../../core/services/apu.service';
import { ProjectContextService } from '../../../core/services/project-context.service';

/** Conteo de uso y costo de insumos del proyecto (`GET /projects/{id}/resource-usage`). */
@Component({
  selector: 'app-resource-usage',
  imports: [DecimalPipe, RouterLink, MessageModule, TableModule],
  template: `
    <div class="page">
      <a [routerLink]="['/proyectos', projectId, 'insumos']">← Insumos</a>
      <h2>Uso de insumos</h2>
      <p class="page__subtitle">{{ projectContext.project()?.name }}</p>

      @if (loading()) {
        <p>Cargando…</p>
      } @else if (errorMessage()) {
        <p-message severity="error" [text]="errorMessage()!" />
      } @else if (report(); as data) {
        <p><strong>Costo total:</strong> {{ data.totalCost !== null ? (data.totalCost | number: '1.0-2') : '—' }}</p>
        @for (group of data.resources; track group.resourceType) {
          <h3>{{ group.resourceTypeName }} — {{ group.subtotal !== null ? (group.subtotal | number: '1.0-2') : '—' }}</h3>
          <p-table [value]="group.items">
            <ng-template pTemplate="header">
              <tr><th>Descripción</th><th>Unidad</th><th>Precio unitario</th><th>Cantidad</th><th>Total</th></tr>
            </ng-template>
            <ng-template pTemplate="body" let-item>
              <tr>
                <td>{{ item.description }}</td>
                <td>{{ item.unit || '—' }}</td>
                <td>{{ item.unitPrice !== null ? (item.unitPrice | number: '1.0-2') : '—' }}</td>
                <td>{{ item.quantity | number: '1.0-4' }}</td>
                <td>{{ item.totalPrice !== null ? (item.totalPrice | number: '1.0-2') : '—' }}</td>
              </tr>
            </ng-template>
          </p-table>
        } @empty {
          <p>El proyecto todavía no usa insumos en sus APU.</p>
        }
      }
    </div>
  `
})
export class ResourceUsage {
  readonly projectContext = inject(ProjectContextService);
  readonly projectId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  readonly report = signal<ResourceUsageReport | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    this.projectContext.load(this.projectId);
    inject(ApuService)
      .resourceUsage(this.projectId)
      .subscribe({
        next: (report) => {
          this.report.set(report);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.errorMessage.set(resolveApiError(error).message);
          this.loading.set(false);
        }
      });
  }
}
