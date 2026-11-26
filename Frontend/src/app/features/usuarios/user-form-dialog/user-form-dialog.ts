import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { SelectModule } from 'primeng/select';

import { LocationFields } from '../../../core/forms/location-fields/location-fields';
import { PASSWORD_HINT, PASSWORD_VALIDATORS } from '../../../core/forms/password';
import { resolveApiError } from '../../../core/http/api-error';
import { DocumentType } from '../../../core/models/catalog.model';
import { Company } from '../../../core/models/company.model';
import { UserListItem } from '../../../core/models/user.model';
import { CatalogService } from '../../../core/services/catalog.service';
import { UserService } from '../../../core/services/user.service';

/** Alta (`POST /users`) y edición (`PUT /users/{id}`) administrativa de usuarios. */
@Component({
  selector: 'app-user-form-dialog',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    MessageModule,
    PasswordModule,
    SelectModule,
    LocationFields
  ],
  templateUrl: './user-form-dialog.html'
})
export class UserFormDialog {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  private readonly catalogService = inject(CatalogService);
  private readonly messageService = inject(MessageService);

  readonly visible = model(false);
  /** Usuario a editar; `null` crea uno nuevo. */
  readonly user = input<UserListItem | null>(null);
  readonly companies = input<Company[]>([]);
  readonly roleOptions = input<{ label: string; value: string }[]>([]);
  readonly saved = output<void>();

  readonly isEdit = computed(() => this.user() !== null);
  readonly documentTypes = signal<DocumentType[]>([]);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly passwordHint = PASSWORD_HINT;
  /** El selector de ubicación se recrea en cada apertura para no arrastrar listas anteriores. */
  readonly open = signal(false);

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
    password: [''],
    assignedRoleCode: ['PRESUPUESTADOR'],
    companyId: [null as string | null],
    residence: this.fb.group({
      countryId: [null as string | null, Validators.required],
      departmentId: [null as string | null, Validators.required],
      municipalityId: [null as string | null, Validators.required]
    })
  });

  constructor() {
    this.catalogService.documentTypes().subscribe((res) => this.documentTypes.set(res.items));
  }

  prepare(): void {
    const user = this.user();
    this.errorMessage.set(null);
    this.saving.set(false);
    this.form.reset({ assignedRoleCode: 'PRESUPUESTADOR' });
    const password = this.form.controls.password;
    password.setValidators(user ? [] : PASSWORD_VALIDATORS);
    password.updateValueAndValidity();

    if (user) {
      this.form.patchValue({
        firstName: user.firstName,
        middleName: user.middleName ?? '',
        lastName: user.lastName,
        secondLastName: user.secondLastName ?? '',
        documentType: user.documentType,
        documentNumber: user.documentNumber,
        email: user.email,
        username: user.username
      });
    }
    this.open.set(true);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorMessage.set('Revisa los campos obligatorios, la residencia y la política de contraseña.');
      return;
    }

    const v = this.form.getRawValue();
    const person = {
      firstName: v.firstName!,
      middleName: v.middleName || null,
      lastName: v.lastName!,
      secondLastName: v.secondLastName || null,
      documentType: v.documentType!,
      documentNumber: v.documentNumber!,
      birthDate: v.birthDate!,
      email: v.email!,
      username: v.username!,
      professionalCard: null,
      professionalCardIssuedAt: null,
      professionalCardFilePath: null,
      residence: {
        countryId: v.residence.countryId!,
        departmentId: v.residence.departmentId!,
        municipalityId: v.residence.municipalityId!
      }
    };
    const user = this.user();
    const request$ = user
      ? this.userService.update(user.userId, person)
      : this.userService.create({
          ...person,
          password: v.password!,
          assignedRoleCode: v.assignedRoleCode!,
          companyId: v.companyId
        });

    this.saving.set(true);
    this.errorMessage.set(null);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.visible.set(false);
        this.messageService.add({ severity: 'success', summary: user ? 'Usuario actualizado' : 'Usuario creado' });
        this.saved.emit();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(resolveApiError(error).message);
      }
    });
  }
}
