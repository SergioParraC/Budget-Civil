import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { PASSWORD_HINT, PASSWORD_VALIDATORS } from '../../../core/forms/password';
import { resolveApiError } from '../../../core/http/api-error';
import { AccountService } from '../../../core/services/account.service';

/**
 * Alta del primer administrador (`POST /admin/bootstrap/first-administrator`). El servidor la rechaza si
 * ya existe uno. No pide residencia: es opcional en el bootstrap y se completa luego en el perfil.
 */
@Component({
  selector: 'app-configuracion-inicial',
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, CardModule, InputTextModule, MessageModule, PasswordModule],
  template: `
    <div class="auth-page">
      <p-card header="Primer administrador" class="auth-page__card">
        @if (done()) {
          <div class="form-stack">
            <p-message severity="success" text="Administrador creado." />
            <a routerLink="/login">Iniciar sesión</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="form-stack">
            <div class="field"><label for="bFirst">Primer nombre</label><input id="bFirst" pInputText formControlName="firstName" /></div>
            <div class="field"><label for="bLast">Primer apellido</label><input id="bLast" pInputText formControlName="lastName" /></div>
            <div class="field"><label for="bDocType">Tipo de documento (código, p. ej. CC)</label><input id="bDocType" pInputText formControlName="documentType" /></div>
            <div class="field"><label for="bDoc">Número de documento</label><input id="bDoc" pInputText formControlName="documentNumber" /></div>
            <div class="field"><label for="bBirth">Fecha de nacimiento</label><input id="bBirth" type="date" pInputText formControlName="birthDate" /></div>
            <div class="field"><label for="bEmail">Correo</label><input id="bEmail" type="email" pInputText formControlName="email" /></div>
            <div class="field"><label for="bUser">Usuario</label><input id="bUser" pInputText formControlName="username" /></div>
            <div class="field">
              <label>Contraseña</label>
              <p-password formControlName="password" [feedback]="false" [toggleMask]="true" [fluid]="true" ariaLabel="Contraseña" />
              <small>{{ hint }}</small>
            </div>
            @if (errorMessage()) {
              <p-message severity="error" [text]="errorMessage()!" />
            }
            <p-button type="submit" label="Crear administrador" [loading]="saving()" />
            <a routerLink="/login">Volver al inicio de sesión</a>
          </form>
        }
      </p-card>
    </div>
  `
})
export class ConfiguracionInicial {
  private readonly accountService = inject(AccountService);

  readonly hint = PASSWORD_HINT;
  readonly saving = signal(false);
  readonly done = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    documentType: ['CC', Validators.required],
    documentNumber: ['', Validators.required],
    birthDate: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    username: ['', [Validators.required, Validators.minLength(4)]],
    password: ['', PASSWORD_VALIDATORS]
  });

  submit(): void {
    if (this.form.invalid) {
      this.errorMessage.set(`Completa todos los campos. ${PASSWORD_HINT}`);
      return;
    }
    this.saving.set(true);
    this.errorMessage.set(null);
    this.accountService
      .createFirstAdministrator({ ...this.form.getRawValue(), countryId: null, departmentId: null, municipalityId: null })
      .subscribe({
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
