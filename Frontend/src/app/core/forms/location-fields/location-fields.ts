import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';

import { Country, Department, Municipality } from '../../models/catalog.model';
import { CatalogService } from '../../services/catalog.service';

/**
 * País, departamento y municipio en cascada sobre los controles `countryId`, `departmentId` y
 * `municipalityId` del grupo recibido. Funciona también cuando el grupo se rellena después (edición).
 */
@Component({
  selector: 'app-location-fields',
  imports: [ReactiveFormsModule, SelectModule],
  template: `
    <div class="form-columns" [formGroup]="group()">
      <div class="field">
        <label>País</label>
        <p-select formControlName="countryId" [options]="countries()" optionLabel="name" optionValue="id"
          appendTo="body" [showClear]="true" placeholder="Selecciona" ariaLabel="País" />
      </div>
      <div class="field">
        <label>Departamento</label>
        <p-select formControlName="departmentId" [options]="departments()" optionLabel="name" optionValue="id"
          appendTo="body" [filter]="true" filterBy="name" [showClear]="true" placeholder="Selecciona"
          ariaLabel="Departamento" />
      </div>
      <div class="field">
        <label>Municipio</label>
        <p-select formControlName="municipalityId" [options]="municipalities()" optionLabel="name" optionValue="id"
          appendTo="body" [filter]="true" filterBy="name" [showClear]="true" placeholder="Selecciona"
          ariaLabel="Municipio" />
      </div>
    </div>
  `
})
export class LocationFields implements OnInit {
  private readonly catalogService = inject(CatalogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly group = input.required<FormGroup>();

  readonly countries = signal<Country[]>([]);
  readonly departments = signal<Department[]>([]);
  readonly municipalities = signal<Municipality[]>([]);

  private loadedCountry: string | null = null;
  private loadedDepartment: string | null = null;

  ngOnInit(): void {
    this.catalogService.countries().subscribe((res) => this.countries.set(res.items));
    this.group()
      .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.sync());
    this.sync();
  }

  /** Recarga las listas dependientes solo cuando cambia el valor padre. */
  private sync(): void {
    const value = this.group().getRawValue();
    const countryId: string | null = value.countryId || null;
    const departmentId: string | null = value.departmentId || null;

    if (countryId !== this.loadedCountry) {
      const changedByUser = this.loadedCountry !== null;
      this.loadedCountry = countryId;
      this.departments.set([]);
      if (countryId) {
        this.catalogService.departments(countryId).subscribe((res) => this.departments.set(res.items));
      }
      if (changedByUser) {
        this.loadedDepartment = null;
        this.municipalities.set([]);
        this.group().patchValue({ departmentId: null, municipalityId: null }, { emitEvent: false });
        return;
      }
    }

    if (departmentId !== this.loadedDepartment) {
      const changedByUser = this.loadedDepartment !== null;
      this.loadedDepartment = departmentId;
      this.municipalities.set([]);
      if (changedByUser) {
        this.group().patchValue({ municipalityId: null }, { emitEvent: false });
      }
      if (departmentId) {
        this.catalogService.municipalities(departmentId).subscribe((res) => this.municipalities.set(res.items));
      }
    }
  }
}
