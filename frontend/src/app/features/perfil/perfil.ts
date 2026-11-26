import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { SelectModule } from 'primeng/select';

import { AuthService } from '../../core/auth/auth.service';
import { LocationFields } from '../../core/forms/location-fields/location-fields';
import { PASSWORD_HINT, PASSWORD_VALIDATORS } from '../../core/forms/password';
import { resolveApiError } from '../../core/http/api-error';
import { DocumentType } from '../../core/models/catalog.model';
import { AccountService } from '../../core/services/account.service';
import { CatalogService } from '../../core/services/catalog.service';

/** Perfil propio (`GET/PUT /profile/me`) y cambio de contraseña (`POST /profile/me/change-password`). */
@Component({
  selector: 'app-perfil',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    CardModule,
    InputTextModule,
    MessageModule,
    PasswordModule,
    SelectModule,
    LocationFields
  ],
  templateUrl: './perfil.html'
})
export class Perfil {
  private readonly fb = inject(FormBuilder);
  private readonly accountService = inject(AccountService);
  private readonly catalogService = inject(CatalogService);
  private readonly messageService = inject(MessageService);

  readonly currentUser = inject(AuthService).currentUser;
  readonly documentTypes = signal<DocumentType[]>([]);
  readonly loaded = signal(false);
  readonly saving = signal(false);
  readonly changing = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly passwordHint = PASSWORD_HINT;

  readonly form = this.fb.group({
    firstName: ['', Validators.required],
    middleName: [''],
    lastName: ['', Validators.required],
    secondLastName: [''],
    documentType: ['', Validators.required],
    documentNumber: ['', Validators.required],
    birthDate: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    username: ['', [Validators.required, Validators.minLength(4)]],
    professionalCard: [''],
    professionalCardIssuedAt: [''],
    professionalCardFilePath: [''],
    residence: this.fb.group({
      countryId: [null as string | null, Validators.required],
      departmentId: [null as string | null, Validators.required],
      municipalityId: [null as string | null, Validators.required]
    })
  });

  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', PASSWORD_VALIDATORS]
  });

  constructor() {
    this.catalogService.documentTypes().subscribe((res) => this.documentTypes.set(res.items));
    this.load();
  }

  load(): void {
    this.errorMessage.set(null);
    this.accountService.getProfile().subscribe({
      next: (me) => {
        const p = me.profile;
        this.form.reset({
          firstName: p.firstName,
          middleName: p.middleName ?? '',
          lastName: p.lastName,
          secondLastName: p.secondLastName ?? '',
          documentType: p.documentType,
          documentNumber: p.documentNumber,
          birthDate: p.birthDate,
          email: me.email,
          username: me.username,
          professionalCard: p.professionalCard ?? '',
          professionalCardIssuedAt: p.professionalCardIssuedAt ?? '',
          professionalCardFilePath: p.professionalCardFilePath ?? '',
          residence: {
            countryId: p.residence.countryId ?? null,
            departmentId: p.residence.departmentId ?? null,
            municipalityId: p.residence.municipalityId ?? null
          }
        });
        this.loaded.set(true);
      },
      error: (error: unknown) => this.errorMessage.set(resolveApiError(error).message)
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorMessage.set('Completa los campos obligatorios, incluida la residencia.');
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set(null);
    this.accountService
      .updateProfile({
        firstName: v.firstName!,
        middleName: v.middleName || null,
        lastName: v.lastName!,
        secondLastName: v.secondLastName || null,
        documentType: v.documentType!,
        documentNumber: v.documentNumber!,
        birthDate: v.birthDate!,
        email: v.email!,
        username: v.username!,
        professionalCard: v.professionalCard || null,
        professionalCardIssuedAt: v.professionalCardIssuedAt || null,
        professionalCardFilePath: v.professionalCardFilePath || null,
        residence: {
          countryId: v.residence.countryId!,
          departmentId: v.residence.departmentId!,
          municipalityId: v.residence.municipalityId!
        }
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.messageService.add({ severity: 'success', summary: 'Perfil actualizado' });
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.errorMessage.set(resolveApiError(error).message);
        }
      });
  }

  changePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.changing.set(true);
    this.accountService.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.changing.set(false);
        this.passwordForm.reset();
        this.messageService.add({ severity: 'success', summary: 'Contraseña actualizada' });
      },
      error: (error: unknown) => {
        this.changing.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cambiar la contraseña',
          detail: resolveApiError(error).message
        });
      }
    });
  }
}
