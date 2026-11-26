import { Routes } from '@angular/router';

import { authGuard } from './core/auth/auth.guard';
import { permissionGuard } from './core/auth/permission.guard';
import { Permission } from './core/auth/permissions';
import { MainLayout } from './core/layout/main-layout';
import { unsavedChangesGuard } from './features/wbs/apu-edit/unsaved-changes.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login)
  },
  {
    path: 'registro',
    loadComponent: () => import('./features/auth/registro/registro').then((m) => m.Registro)
  },
  {
    path: 'recuperar-contrasena',
    loadComponent: () =>
      import('./features/auth/recuperar-contrasena/recuperar-contrasena').then((m) => m.RecuperarContrasena)
  },
  {
    path: 'restablecer-contrasena',
    loadComponent: () =>
      import('./features/auth/restablecer-contrasena/restablecer-contrasena').then((m) => m.RestablecerContrasena)
  },
  {
    path: 'verificar-correo',
    loadComponent: () => import('./features/auth/verificar-correo/verificar-correo').then((m) => m.VerificarCorreo)
  },
  {
    path: 'configuracion-inicial',
    loadComponent: () =>
      import('./features/auth/configuracion-inicial/configuracion-inicial').then((m) => m.ConfiguracionInicial)
  },
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard)
      },
      {
        path: 'proyectos',
        loadComponent: () => import('./features/proyectos/proyecto-list/proyecto-list').then((m) => m.ProyectoList)
      },
      {
        path: 'proyectos/nuevo',
        loadComponent: () => import('./features/proyectos/proyecto-form/proyecto-form').then((m) => m.ProyectoForm)
      },
      {
        path: 'proyectos/:id/edt',
        canActivate: [permissionGuard(Permission.wbsRead)],
        loadComponent: () => import('./features/wbs/edt/edt').then((m) => m.Edt)
      },
      {
        path: 'proyectos/:id/edt/items/nuevo',
        canActivate: [permissionGuard(Permission.wbsRead)],
        loadComponent: () => import('./features/wbs/apu-create/apu-create').then((m) => m.ApuCreate)
      },
      {
        path: 'proyectos/:id/edt/copiar-apu',
        canActivate: [permissionGuard(Permission.apusWrite)],
        loadComponent: () => import('./features/wbs/apu-copy/apu-copy').then((m) => m.ApuCopy)
      },
      {
        path: 'proyectos/:id/uso-insumos',
        canActivate: [permissionGuard(Permission.resourcesRead)],
        loadComponent: () =>
          import('./features/resources/resource-usage/resource-usage').then((m) => m.ResourceUsage)
      },
      {
        path: 'proyectos/:id/edt/items/:itemId/apu',
        canActivate: [permissionGuard(Permission.apusRead)],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./features/wbs/apu-edit/apu-edit').then((m) => m.ApuEdit)
      },
      {
        path: 'proyectos/:id/insumos',
        canActivate: [permissionGuard(Permission.resourcesRead)],
        loadComponent: () =>
          import('./features/resources/resource-list/resource-list').then((m) => m.ResourceList)
      },
      {
        path: 'proyectos/:id',
        loadComponent: () => import('./features/proyectos/proyecto-detalle/proyecto-detalle').then((m) => m.ProyectoDetalle)
      },
      {
        path: 'companias',
        canActivate: [permissionGuard(Permission.companiesRead)],
        loadComponent: () => import('./features/companias/compania-list/compania-list').then((m) => m.CompaniaList)
      },
      {
        path: 'usuarios',
        canActivate: [permissionGuard(Permission.usersRead)],
        loadComponent: () => import('./features/usuarios/usuario-list/usuario-list').then((m) => m.UsuarioList)
      },
      {
        path: 'proveedores',
        canActivate: [permissionGuard(Permission.suppliersRead)],
        loadComponent: () => import('./features/proveedores/proveedor-list').then((m) => m.ProveedorList)
      },
      {
        path: 'auditoria',
        canActivate: [permissionGuard(Permission.auditBootstrapRead)],
        loadComponent: () => import('./features/auditoria/auditoria').then((m) => m.Auditoria)
      },
      {
        path: 'catalogo-publico',
        canActivate: [permissionGuard(Permission.apuPublicRead)],
        loadComponent: () => import('./features/catalogo-publico/catalogo-publico').then((m) => m.CatalogoPublico)
      },
      {
        path: 'perfil',
        loadComponent: () => import('./features/perfil/perfil').then((m) => m.Perfil)
      }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
