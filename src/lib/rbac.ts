import type { AuthUser } from './auth';

export type Permission =
  | 'admin:access'
  | 'billing:manage'
  | 'users:manage'
  | 'catalog:manage'
  | 'data:read_all'
  | 'data:read_own'
  | 'data:write_own';

const ROLE_PERMISSIONS: Record<AuthUser['role'], Permission[]> = {
  admin: ['admin:access', 'billing:manage', 'users:manage', 'catalog:manage', 'data:read_all', 'data:read_own', 'data:write_own'],
  commercial: ['data:read_own', 'data:write_own'],
};

export function hasPermission(user: AuthUser | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  return ROLE_PERMISSIONS[user.role]?.includes(permission) ?? false;
}

export function assertPermission(user: AuthUser | null | undefined, permission: Permission): void {
  if (!hasPermission(user, permission)) {
    throw new Error('Accès refusé: permission insuffisante.');
  }
}

export function canAccessAdmin(user: AuthUser | null | undefined): boolean {
  return hasPermission(user, 'admin:access');
}
