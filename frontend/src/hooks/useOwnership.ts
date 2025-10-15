import { useAuth } from '../contexts/AuthContext';

interface Resource {
  created_by?: string;
}

export function useOwnership() {
  const { user } = useAuth();
  
  const isOwner = (resource: Resource): boolean => {
    if (!user || !resource) return false;
    return resource.created_by === user.id;
  };
  
  const canEdit = (resource: Resource): boolean => {
    if (!user) return false;
    if (user.role === 'Admin') return true;
    if (user.role === 'User') return isOwner(resource);
    return false;
  };
  
  const canDelete = (resource: Resource): boolean => {
    return canEdit(resource);
  };
  
  return {
    isOwner,
    canEdit,
    canDelete
  };
}
