export interface Incident {
  incident_id: string;
  title: string;
  assignee: string;
  assignee_name?: string;
  due_date: string;
  status: 'open' | 'closed';
  completed_date?: string;
  content: string;
  image_urls?: string[];
  created_at: string;
  updated_at: string;
  created_by?: string;
  created_by_email?: string;
  created_by_name?: string;
  updated_by?: string;
}

export interface IncidentFormData {
  title: string;
  assignee: string;
  due_date: string;
  content: string;
  status?: 'open' | 'closed';
  completed_date?: string;
  image_urls?: string[];
}

export interface PaginationData {
  current_page: number;
  total_pages: number;
  total_count: number;
  limit: number;
}
