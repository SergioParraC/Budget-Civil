import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';

import { AuthService } from '../../core/auth/auth.service';
import { Permission } from '../../core/auth/permissions';
import { LocationFields } from '../../core/forms/location-fields/location-fields';
import { resolveApiError } from '../../core/http/api-error';
import { Company } from '../../core/models/company.model';
import { ProjectListItem } from '../../core/models/project.model';
import { LocationAlert, SupplierDetail } from '../../core/models/resource.model';
import { CompanyService } from '../../core/services/company.service';
import { ProjectService } from '../../core/services/project.service';
import { SupplierService } from '../../core/services/supplier.service';

/** Directorio de proveedores: listado, alta, edición, estado y alerta de ubicación (`/suppliers`). */
@Component({
  selector: 'app-proveedor-list',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    MessageModule,
    SelectModule,
    TableModule,
    TagModule,
    TextareaModule,
    LocationFields
  ],
  templateUrl: './proveedor-list.html'
})
export class ProveedorList {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly supplierService = inject(SupplierService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);

  readonly canWrite = this.authService.can(Permission.suppliersWrite);
  /** Solo quien lista compañías (Administrador) elige de cuál consultar. */
  readonly canListCompanies = this.authService.can(Permission.companiesRead);

  readonly companies = signal<Company[]>([]);
  readonly projects = signal<ProjectListItem[]>([]);
  readonly suppliers = signal<SupplierDetail[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  businessName = '';
  contactName = '';
  companyId: string | null = null;
  first = 0;
  rows = 10;

  readonly editing = signal<SupplierDetail | null>(null);
  formVisible = false;
  formOpen = false;

  readonly alertSupplier = signal<SupplierDetail | null>(null);
  readonly alert = signal<LocationAlert | null>(null);
  alertVisible = false;
  alertProjectId: string | null = null;

  readonly form = this.fb.group({
    businessName: ['', [Validators.required, Validators.maxLength(200)]],
    contactName: ['', Validators.maxLength(150)],
    contactPhone: ['', Validators.maxLength(30)],
    email: ['', [Validators.email, Validators.maxLength(254)]],
    address: ['', Validators.maxLength(300)],
    observations: ['', Validators.maxLength(1000)],
    location: this.fb.group({
      countryId: [null as string | null],
      departmentId: [null as string | null],
      municipalityId: [null as string | null]
    })
  });

  constructor() {
    if (this.canListCompanies) {
      inject(CompanyService)
        .list({ pageSize: 100 })
        .subscribe((res) => this.companies.set(res.items));
    }
    if (this.authService.can(Permission.projectsRead)) {
      inject(ProjectService)
        .list({ pageSize: 100 })
        .subscribe((res) => this.projects.set(res.items));
    }
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    this.first = event.first ?? 0;
    this.rows = event.rows ?? 10;
    this.load();
  }

  search(): void {
    this.first = 0;
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.supplierService
      .list({
        businessName: this.businessName,
        contactName: this.contactName,
        companyId: this.companyId ?? undefined,
        page: Math.floor(this.first / this.rows) + 1,
        pageSize: this.rows
      })
      .subscribe({
        next: (res) => {
          this.suppliers.set(res.items);
          this.total.set(res.totalItems);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.suppliers.set([]);
          this.total.set(0);
          this.fail('No se pudieron cargar los proveedores', error);
        }
      });
  }

  openForm(supplier: SupplierDetail | null): void {
    this.editing.set(supplier);
    this.formError.set(null);
    this.form.reset({
      businessName: supplier?.businessName ?? '',
      contactName: supplier?.contactName ?? '',
      contactPhone: supplier?.contactPhone ?? '',
      email: supplier?.email ?? '',
      address: supplier?.address ?? '',
      observations: supplier?.observations ?? '',
      location: {
        countryId: supplier?.countryId ?? null,
        departmentId: supplier?.departmentId ?? null,
        municipalityId: supplier?.municipalityId ?? null
      }
    });
    this.formOpen = true;
    this.formVisible = true;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formError.set('La razón social es obligatoria y el correo debe ser válido.');
      return;
    }
    const v = this.form.getRawValue();
    const request = {
      businessName: v.businessName!.trim(),
      contactName: v.contactName?.trim() || null,
      contactPhone: v.contactPhone?.trim() || null,
      email: v.email?.trim() || null,
      address: v.address?.trim() || null,
      observations: v.observations?.trim() || null,
      countryId: v.location.countryId,
      departmentId: v.location.departmentId,
      municipalityId: v.location.municipalityId
    };
    const current = this.editing();
    const request$ = current
      ? this.supplierService.update(current.supplierId, { ...request, rowVersion: current.rowVersion })
      : this.supplierService.create(request);

    this.saving.set(true);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.formVisible = false;
        this.messageService.add({ severity: 'success', summary: 'Proveedor guardado' });
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(resolveApiError(error).message);
      }
    });
  }

  toggleStatus(supplier: SupplierDetail): void {
    const activate = !supplier.isActive;
    this.confirmationService.confirm({
      header: activate ? 'Activar proveedor' : 'Desactivar proveedor',
      message: `¿Confirmas ${activate ? 'activar' : 'desactivar'} a "${supplier.businessName}"?`,
      accept: () =>
        this.supplierService.setStatus(supplier.supplierId, activate).subscribe({
          next: () => this.load(),
          error: (error: unknown) => this.fail('No se pudo cambiar el estado', error)
        })
    });
  }

  openAlert(supplier: SupplierDetail): void {
    this.alertSupplier.set(supplier);
    this.alert.set(null);
    this.alertProjectId = null;
    this.alertVisible = true;
  }

  compareLocation(): void {
    const supplier = this.alertSupplier();
    this.alert.set(null);
    if (!supplier || !this.alertProjectId) {
      return;
    }
    this.supplierService.locationAlert(supplier.supplierId, this.alertProjectId).subscribe({
      next: (alert) => this.alert.set(alert),
      error: (error: unknown) => this.fail('No se pudo comparar la ubicación', error)
    });
  }

  private fail(summary: string, error: unknown): void {
    this.messageService.add({ severity: 'error', summary, detail: resolveApiError(error).message });
  }
}
