import { Component, inject, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';

import { resolveApiError } from '../../../core/http/api-error';
import { ProjectListItem } from '../../../core/models/project.model';
import { MATRIX_RESOURCE_TYPE_CODE, Resource } from '../../../core/models/resource.model';
import { ApuService } from '../../../core/services/apu.service';
import { ProjectService } from '../../../core/services/project.service';
import { ResourceService } from '../../../core/services/resource.service';

/** Copia una Matriz de otro proyecto de la compañía (`POST /matrices/copy`). */
@Component({
  selector: 'app-matrix-copy-dialog',
  imports: [FormsModule, ButtonModule, DialogModule, SelectModule],
  template: `
    <p-dialog [visible]="visible()" (visibleChange)="visible.set($event)" (onShow)="prepare()" [modal]="true"
      header="Copiar Matriz" [style]="{ width: '32rem', maxWidth: '95vw' }">
      <div class="form-stack">
        <div class="field">
          <label>Proyecto de origen</label>
          <p-select [options]="projects()" optionLabel="name" optionValue="projectId" [(ngModel)]="sourceProjectId"
            [filter]="true" filterBy="name" appendTo="body" ariaLabel="Proyecto de origen" (onChange)="loadMatrices()" />
        </div>
        <div class="field">
          <label>Matriz</label>
          <p-select [options]="matrices()" optionLabel="description" optionValue="resourceId" [(ngModel)]="matrixId"
            [filter]="true" filterBy="description" appendTo="body" ariaLabel="Matriz"
            emptyMessage="El proyecto no tiene matrices" />
        </div>
      </div>
      <ng-template pTemplate="footer">
        <p-button label="Cancelar" [text]="true" (onClick)="visible.set(false)" />
        <p-button label="Copiar" icon="pi pi-copy" [loading]="saving()" [disabled]="!matrixId" (onClick)="copy()" />
      </ng-template>
    </p-dialog>
  `
})
export class MatrixCopyDialog {
  private readonly apuService = inject(ApuService);
  private readonly projectService = inject(ProjectService);
  private readonly resourceService = inject(ResourceService);
  private readonly messageService = inject(MessageService);

  readonly visible = model(false);
  readonly projectId = input.required<string>();
  readonly copied = output<void>();

  readonly projects = signal<ProjectListItem[]>([]);
  readonly matrices = signal<Resource[]>([]);
  readonly saving = signal(false);
  sourceProjectId: string | null = null;
  matrixId: string | null = null;

  prepare(): void {
    this.sourceProjectId = null;
    this.matrixId = null;
    this.matrices.set([]);
    this.projectService.list({ pageSize: 100 }).subscribe({
      next: (res) => this.projects.set(res.items.filter((p) => p.projectId !== this.projectId())),
      error: (error: unknown) => this.fail(error)
    });
  }

  loadMatrices(): void {
    const sourceId = this.sourceProjectId;
    this.matrixId = null;
    this.matrices.set([]);
    if (!sourceId) {
      return;
    }
    this.resourceService.types(sourceId).subscribe({
      next: (types) => {
        const matrixType = types.find((t) => t.code === MATRIX_RESOURCE_TYPE_CODE);
        if (!matrixType) {
          return;
        }
        this.resourceService.list(sourceId, { resourceTypeId: matrixType.id, pageSize: 100 }).subscribe({
          next: (res) => this.matrices.set(res.items),
          error: (error: unknown) => this.fail(error)
        });
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  copy(): void {
    if (!this.matrixId) {
      return;
    }
    this.saving.set(true);
    this.apuService.copyMatrix(this.projectId(), this.matrixId).subscribe({
      next: () => {
        this.saving.set(false);
        this.visible.set(false);
        this.messageService.add({ severity: 'success', summary: 'Matriz copiada' });
        this.copied.emit();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.fail(error);
      }
    });
  }

  private fail(error: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: 'No se pudo copiar la Matriz',
      detail: resolveApiError(error).message
    });
  }
}
