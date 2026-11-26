import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { PASSWORD_HINT, PASSWORD_VALIDATORS } from '../../../core/forms/password';
import { resolveApiError } from '../../../core/http/api-error';
import { AccountService } from '../../../core/services/account.service';

/** Confirma la recuperación con el código recibido (`POST /auth/password-recovery/confirm`). */
@Component({
  selector: 'app-restablecer-contrasena',
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, CardModule, InputTextModule, MessageModule, PasswordModule],
  template: `
    <div class="auth-page">
      <p-card header="Restablecer contraseña" class="auth-page__card">
        @if (done()) {
          <div class="form-stack">
            <p-message severity="success" text="Contraseña actualizada." />
            <a routerLink="/login">Iniciar sesión</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="form-stack">
            <div class="field">
              <label for="token">Código recibido</label>
              <input id="token" pInputText formControlName="token" />
            </div>
            <div class="field">
              <label>Contraseña nueva</label>
              <p-password formControlName="newPassword" [feedback]="false" [toggleMask]="true" [fluid]="true" ariaLabel="Contraseña nueva" />
              <small>{{ hint }}</small>
            </div>
            @if (errorMessage()) {
              <p-message severity="error" [text]="errorMessage()!" />
            }
            <p-button type="submit" label="Cambiar contraseña" [loading]="saving()" />
            <a routerLink="/login">Volver al inicio de sesión</a>
          </form>
        }
      </p-card>
    </div>
  `
})
export class RestablecerContrasena {
  private readonly accountService = inject(AccountService);

  readonly hint = PASSWORD_HINT;
  readonly saving = signal(false);
  readonly done = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    token: [inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '', Validators.required],
    newPassword: ['', PASSWORD_VALIDATORS]
  });

  submit(): void {
    if (this.form.invalid) {
      this.errorMessage.set(`Escribe el código y una contraseña válida. ${PASSWORD_HINT}`);
      return;
    }
    const { token, newPassword } = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set(null);
    this.accountService.confirmPasswordRecovery(token.trim(), newPassword).subscribe({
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
