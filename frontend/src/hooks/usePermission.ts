import { useAuth, Role } from '../contexts/AuthContext';

export type Permission = 'read' | 'create' | 'update' | 'delete';

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  Admin: ['read', 'create', 'update', 'delete'],
  User: ['read', 'create', 'update', 'delete'],
  ReadOnly: ['read']
};

export function usePermission() {
  const { user } = useAuth();
  
  const hasPermission = (permission: Permission): boolean => {
    if (!user) return false;
    return ROLE_PERMISSIONS[user.role]?.includes(permission) || false;
  };
  
  const canCreate = hasPermission('create');
  const canUpdate = hasPermission('update');
  const canDelete = hasPermission('delete');
  
  return {
    hasPermission,
    canCreate,
    canUpdate,
    canDelete
  };
}
