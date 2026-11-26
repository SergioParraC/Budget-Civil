export interface Residence {
  countryId: string;
  departmentId: string;
  municipalityId: string;
}

export interface PersonData {
  firstName: string;
  middleName: string | null;
  lastName: string;
  secondLastName: string | null;
  documentType: string;
  documentNumber: string;
  birthDate: string;
  email: string;
  username: string;
  professionalCard: string | null;
  professionalCardIssuedAt: string | null;
  professionalCardFilePath: string | null;
}

export interface UpdatePersonRequest extends PersonData {
  residence: Residence;
}

export interface CreateUserRequest extends UpdatePersonRequest {
  password: string;
  assignedRoleCode: string;
  companyId: string | null;
}

export interface MyProfile {
  userId: string;
  email: string;
  username: string;
  companyId: string | null;
  roleCode: string;
  accountEnabled: boolean;
  profile: Omit<PersonData, 'email' | 'username'> & {
    residence: Partial<Residence>;
  };
}

export interface BootstrapAdminRequest {
  firstName: string;
  lastName: string;
  documentType: string;
  documentNumber: string;
  birthDate: string;
  email: string;
  username: string;
  password: string;
  countryId: string | null;
  departmentId: string | null;
  municipalityId: string | null;
}

export interface BootstrapAuditRecord {
  actor: string;
  action: string;
  target: string;
  occurredAtUtc: string;
  result: string;
}

export interface PublicApu {
  apu_id: string;
  nombre: string;
  version: string;
  is_public: boolean;
}
