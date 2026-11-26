import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MessageModule } from 'primeng/message';
import { TableModule } from 'primeng/table';

import { resolveApiError } from '../../core/http/api-error';
import { BootstrapAuditRecord } from '../../core/models/account.model';
import { AccountService } from '../../core/services/account.service';

/** Registro de auditoría del arranque (`GET /audit/bootstrap`). */
@Component({
  selector: 'app-auditoria',
  imports: [DatePipe, MessageModule, TableModule],
  template: `
    <div class="page">
      <h2>Auditoría de arranque</h2>
      @if (errorMessage()) {
        <p-message severity="error" [text]="errorMessage()!" />
      }
      <p-table [value]="records()" [loading]="loading()" [paginator]="true" [rows]="10">
        <ng-template pTemplate="header">
          <tr><th>Fecha</th><th>Actor</th><th>Acción</th><th>Objetivo</th><th>Resultado</th></tr>
        </ng-template>
        <ng-template pTemplate="body" let-record>
          <tr>
            <td>{{ record.occurredAtUtc | date: 'short' }}</td>
            <td>{{ record.actor }}</td>
            <td>{{ record.action }}</td>
            <td>{{ record.target }}</td>
            <td>{{ record.result }}</td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage"><tr><td colspan="5">Sin registros.</td></tr></ng-template>
      </p-table>
    </div>
  `
})
export class Auditoria {
  readonly records = signal<BootstrapAuditRecord[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    inject(AccountService)
      .bootstrapAudit()
      .subscribe({
        next: (records) => {
          this.records.set(records);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.errorMessage.set(resolveApiError(error).message);
          this.loading.set(false);
        }
      });
  }
}
