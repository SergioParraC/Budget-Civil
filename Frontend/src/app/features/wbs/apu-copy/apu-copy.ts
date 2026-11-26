import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';

import { resolveApiError } from '../../../core/http/api-error';
import { ApuCopyPreviewItem, ApuCopyResolution, ApuListItem } from '../../../core/models/apu.model';
import { ProjectListItem } from '../../../core/models/project.model';
import { WbsNode } from '../../../core/models/wbs.model';
import { ApuService } from '../../../core/services/apu.service';
import { ProjectContextService } from '../../../core/services/project-context.service';
import { ProjectService } from '../../../core/services/project.service';
import { WbsService } from '../../../core/services/wbs.service';

/** Valor del selector que conserva el insumo del origen. */
const KEEP_ORIGIN = 'KEEP_ORIGIN';

interface ResolutionRow extends ApuCopyPreviewItem {
  choice: string | null;
  options: { label: string; value: string }[];
}

/** Copia de un APU de otro proyecto con reconciliación de insumos (`apus/copy/preview` y `apus/copy`). */
@Component({
  selector: 'app-apu-copy',
  imports: [
    DecimalPipe,
    FormsModule,
    RouterLink,
    ButtonModule,
    CardModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    SelectModule,
    TableModule,
    TagModule
  ],
  templateUrl: './apu-copy.html'
})
export class ApuCopy {
  private readonly router = inject(Router);
  private readonly apuService = inject(ApuService);
  private readonly messageService = inject(MessageService);
  readonly projectContext = inject(ProjectContextService);
  readonly projectId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  readonly projects = signal<ProjectListItem[]>([]);
  readonly apus = signal<ApuListItem[]>([]);
  readonly chapters = signal<{ id: string; label: string }[]>([]);
  readonly rows = signal<ResolutionRow[] | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  sourceProjectId: string | null = null;
  search = '';
  selected: ApuListItem | null = null;
  code = '';
  chapterId: string | null = null;
  quantity = 0;

  constructor() {
    this.projectContext.load(this.projectId);
    inject(ProjectService)
      .list({ pageSize: 100 })
      .subscribe({
        next: (res) => this.projects.set(res.items.filter((p) => p.projectId !== this.projectId)),
        error: (error: unknown) => this.errorMessage.set(resolveApiError(error).message)
      });
    inject(WbsService)
      .getTree(this.projectId)
      .subscribe({
        next: (tree) => this.chapters.set(this.flatten(tree.nodes)),
        error: (error: unknown) => this.errorMessage.set(resolveApiError(error).message)
      });
  }

  loadApus(): void {
    this.selected = null;
    this.rows.set(null);
    this.apus.set([]);
    if (!this.sourceProjectId) {
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.apuService.list(this.sourceProjectId, { search: this.search, pageSize: 100 }).subscribe({
      next: (res) => {
        this.apus.set(res.items);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(resolveApiError(error).message);
      }
    });
  }

  select(apu: ApuListItem): void {
    this.selected = apu;
    this.rows.set(null);
    this.errorMessage.set(null);
    this.apuService.copyPreview(this.projectId, apu.apuId).subscribe({
      next: (preview) => {
        // Se ignora una respuesta atrasada de un APU que ya no está seleccionado.
        if (this.selected?.apuId !== preview.sourceApuId) {
          return;
        }
        this.rows.set(
          preview.items.map((item) => ({
            ...item,
            choice: null,
            options: [
              { label: 'Conservar el del origen', value: KEEP_ORIGIN },
              ...item.candidates.map((c) => ({
                label: `Usar: ${c.description} (${c.unit ?? 's/u'}, ${c.unitPrice ?? 's/p'})`,
                value: c.resourceId
              }))
            ]
          }))
        );
      },
      error: (error: unknown) => this.errorMessage.set(resolveApiError(error).message)
    });
  }

  canCopy(): boolean {
    const rows = this.rows();
    return !!rows && !!this.code.trim() && rows.every((r) => !r.requiresResolution || r.choice !== null);
  }

  copy(): void {
    const rows = this.rows();
    if (!this.selected || !rows || !this.canCopy()) {
      return;
    }
    const resolutions: ApuCopyResolution[] = rows
      .filter((r) => r.requiresResolution)
      .map((r) =>
        r.choice === KEEP_ORIGIN
          ? { sourceResourceId: r.sourceResourceId, decision: 'KEEP_ORIGIN' }
          : { sourceResourceId: r.sourceResourceId, decision: 'USE_EXISTING', existingResourceId: r.choice! }
      );

    this.saving.set(true);
    this.errorMessage.set(null);
    this.apuService
      .copy(this.projectId, {
        sourceApuId: this.selected.apuId,
        target: { code: this.code.trim(), wbsChapterId: this.chapterId, quantityWork: this.quantity ?? 0 },
        resolutions
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.messageService.add({ severity: 'success', summary: 'APU copiado' });
          void this.router.navigate(['/proyectos', this.projectId, 'edt']);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.errorMessage.set(resolveApiError(error).message);
        }
      });
  }

  private flatten(nodes: WbsNode[]): { id: string; label: string }[] {
    return nodes
      .filter((n) => n.nodeType === 'CHAPTER')
      .flatMap((n) => [{ id: n.id, label: `${n.code} ${n.name ?? ''}` }, ...this.flatten(n.children)]);
  }
}
