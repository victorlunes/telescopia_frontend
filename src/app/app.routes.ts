import { Routes } from '@angular/router';
import { requireSession, requireVisitor } from './shared/auth';
import { Library } from './library/library';

export const routes: Routes = [
  {
    path: '',
    component: Library,
    canActivate: [requireSession],
    title: 'Meus canvas · Telescopia',
  },
  {
    path: 'entrar',
    canActivate: [requireVisitor],
    loadComponent: () => import('./login/login').then((module) => module.Login),
    title: 'Entrar · Telescopia',
  },
  {
    path: 'canvas/:id',
    canActivate: [requireSession],
    loadComponent: () => import('./editor/editor').then((module) => module.Editor),
    title: 'Canvas · Telescopia',
  },
  { path: '**', redirectTo: '' },
];
