import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { environment } from '../../../environments/environment';
import {
  BootstrapAdminRequest,
  BootstrapAuditRecord,
  MyProfile,
  PublicApu,
  UpdatePersonRequest
} from '../models/account.model';

/** Perfil propio, flujos anónimos de cuenta, auditoría de arranque y catálogo público. */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getProfile() {
    return this.http.get<MyProfile>(`${this.api}/profile/me`);
  }

  updateProfile(request: UpdatePersonRequest) {
    return this.http.put<{ userId: string }>(`${this.api}/profile/me`, request);
  }

  changePassword(currentPassword: string, newPassword: string) {
    return this.http.post<{ passwordUpdated: boolean }>(`${this.api}/profile/me/change-password`, {
      currentPassword,
      newPassword
    });
  }

  confirmEmail(token: string) {
    return this.http.post<void>(`${this.api}/auth/email-verification/confirm`, { token });
  }

  confirmPasswordRecovery(token: string, newPassword: string) {
    return this.http.post<void>(`${this.api}/auth/password-recovery/confirm`, { token, newPassword });
  }

  createFirstAdministrator(adminProfile: BootstrapAdminRequest) {
    return this.http.post<{ administratorCreated: boolean }>(
      `${this.api}/admin/bootstrap/first-administrator`,
      { adminProfile }
    );
  }

  bootstrapAudit() {
    return this.http.get<BootstrapAuditRecord[]>(`${this.api}/audit/bootstrap`);
  }

  publicApus() {
    return this.http.get<PublicApu[]>(`${this.api}/apu/public`);
  }
}
