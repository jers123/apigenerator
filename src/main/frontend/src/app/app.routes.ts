import { Routes } from '@angular/router';
import { unsavedChangesGuard } from './shared/unsaved-changes.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'projects' },
  {
    path: 'projects',
    title: 'Proyectos · API Generator',
    loadComponent: () => import('./draft/project-list/project-list').then((m) => m.ProjectList),
  },
  {
    path: 'projects/:id',
    title: 'Proyecto · API Generator',
    loadComponent: () => import('./project/project-editor/project-editor').then((m) => m.ProjectEditor),
    canDeactivate: [unsavedChangesGuard],
  },
  { path: 'project', redirectTo: 'projects/new' },
  {
    path: 'groups',
    title: 'Grupos · API Generator',
    loadComponent: () => import('./catalog/group-admin/group-admin').then((m) => m.GroupAdmin),
  },
  {
    path: 'databases',
    title: 'Bases de datos · API Generator',
    loadComponent: () => import('./database/engine-admin/engine-admin').then((m) => m.EngineAdmin),
  },
  {
    path: 'security',
    title: 'Seguridad · API Generator',
    loadComponent: () => import('./security/security-admin/security-admin').then((m) => m.SecurityAdmin),
  },
  {
    path: 'docs',
    pathMatch: 'full',
    title: 'Documentación · API Generator',
    loadComponent: () => import('./docs/doc-list/doc-list').then((m) => m.DocList),
  },
  {
    path: 'docs/:name',
    title: 'Documentación · API Generator',
    loadComponent: () => import('./docs/doc-page/doc-page').then((m) => m.DocPage),
  },
  { path: '**', redirectTo: 'projects' },
];