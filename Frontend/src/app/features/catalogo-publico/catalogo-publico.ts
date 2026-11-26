import { Component, inject, signal } from '@angular/core';
import { MessageModule } from 'primeng/message';
import { TableModule } from 'primeng/table';

import { resolveApiError } from '../../core/http/api-error';
import { PublicApu } from '../../core/models/account.model';
import { AccountService } from '../../core/services/account.service';

/** Catálogo público de APU (`GET /apu/public`). */
@Component({
  selector: 'app-catalogo-publico',
  imports: [MessageModule, TableModule],
  template: `
    <div class="page">
      <h2>Catálogo público de APU</h2>
      <p-message severity="info" text="Vista de solo lectura. Por ahora el servidor devuelve datos de demostración." />
      @if (errorMessage()) {
        <p-message severity="error" [text]="errorMessage()!" />
      }
      <p-table [value]="items()" [loading]="loading()">
        <ng-template pTemplate="header"><tr><th>Identificador</th><th>Nombre</th><th>Versión</th></tr></ng-template>
        <ng-template pTemplate="body" let-apu>
          <tr><td>{{ apu.apu_id }}</td><td>{{ apu.nombre }}</td><td>{{ apu.version }}</td></tr>
        </ng-template>
        <ng-template pTemplate="emptymessage"><tr><td colspan="3">No hay APU públicos.</td></tr></ng-template>
      </p-table>
    </div>
  `
})
export class CatalogoPublico {
  readonly items = signal<PublicApu[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    inject(AccountService)
      .publicApus()
      .subscribe({
        next: (items) => {
          this.items.set(items);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.errorMessage.set(resolveApiError(error).message);
          this.loading.set(false);
        }
      });
  }
}
