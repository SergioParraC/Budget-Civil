import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { resolveApiError } from '../../../core/http/api-error';
import { AccountService } from '../../../core/services/account.service';

/** Verificación del correo del autorregistro (`POST /auth/email-verification/confirm`). */
@Component({
  selector: 'app-verificar-correo',
  imports: [FormsModule, RouterLink, ButtonModule, CardModule, InputTextModule, MessageModule],
  template: `
    <div class="auth-page">
      <p-card header="Verificar correo" class="auth-page__card">
        <div class="form-stack">
          @if (done()) {
            <p-message severity="success" text="Correo verificado. Ya puedes iniciar sesión." />
          } @else {
            <div class="field">
              <label for="token">Código de verificación</label>
              <input id="token" pInputText [(ngModel)]="token" (keyup.enter)="submit()" />
            </div>
            @if (errorMessage()) {
              <p-message severity="error" [text]="errorMessage()!" />
            }
            <p-button label="Verificar" [loading]="saving()" [disabled]="!token.trim()" (onClick)="submit()" />
          }
          <a routerLink="/login">Volver al inicio de sesión</a>
        </div>
      </p-card>
    </div>
  `
})
export class VerificarCorreo {
  private readonly accountService = inject(AccountService);

  token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  readonly saving = signal(false);
  readonly done = signal(false);
  readonly errorMessage = signal<string | null>(null);

  submit(): void {
    if (!this.token.trim()) {
      return;
    }
    this.saving.set(true);
    this.errorMessage.set(null);
    this.accountService.confirmEmail(this.token.trim()).subscribe({
      next: () => {
        this.saving.set(false);
        this.done.set(true);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(resolveApiError(error).message);
      }
    });
  }
}
