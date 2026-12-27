export type UserRole = 'student' | 'faculty' | 'admin';

export interface AcademicYear {
  id: string;
  name: string;
  sort_order?: number | null;
  created_at?: string;
}

export interface Batch {
  id: string;
  year_id: string;
  name: string;
  created_at?: string;
}

export interface Profile {
  firebase_uid: string;
  email: string;
  full_name: string;
  role: UserRole;
  year_id: string | null;
  batch_id: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Subject {
  id: string;
  name: string;
  code?: string | null;
  year_id: string;
  batch_id?: string | null;
  semester?: number | null;
  description?: string | null;
  created_at?: string;
}

export interface Material {
  id: string;
  subject_id: string;
  title: string;
  description?: string | null;
  file_url: string;
  file_name?: string | null;
  file_type?: string | null;
  file_size?: number | null;
  uploaded_by?: string | null;
  created_at?: string;
}

export interface Bookmark {
  id: string;
  firebase_uid: string;
  material_id: string;
  created_at?: string;
}

export type Database = {
  public: {
    Tables: {
      academic_years: {
        Row: {
          id: string;
          name: string;
          sort_order: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          sort_order?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          sort_order?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
      batches: {
        Row: {
          id: string;
          year_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          year_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          year_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'batches_year_id_fkey';
            columns: ['year_id'];
            isOneToOne: false;
            referencedRelation: 'academic_years';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          firebase_uid: string;
          email: string;
          full_name: string;
          role: UserRole;
          year_id: string | null;
          batch_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          firebase_uid: string;
          email: string;
          full_name: string;
          role: UserRole;
          year_id?: string | null;
          batch_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          firebase_uid?: string;
          email?: string;
          full_name?: string;
          role?: UserRole;
          year_id?: string | null;
          batch_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_year_id_fkey';
            columns: ['year_id'];
            isOneToOne: false;
            referencedRelation: 'academic_years';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'profiles_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'batches';
            referencedColumns: ['id'];
          },
        ];
      };
      subjects: {
        Row: {
          id: string;
          name: string;
          code: string | null;
          year_id: string;
          batch_id: string | null;
          semester: number | null;
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          code?: string | null;
          year_id: string;
          batch_id?: string | null;
          semester?: number | null;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string | null;
          year_id?: string;
          batch_id?: string | null;
          semester?: number | null;
          description?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'subjects_year_id_fkey';
            columns: ['year_id'];
            isOneToOne: false;
            referencedRelation: 'academic_years';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subjects_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'batches';
            referencedColumns: ['id'];
          },
        ];
      };
      materials: {
        Row: {
          id: string;
          subject_id: string;
          title: string;
          description: string | null;
          file_url: string;
          file_name: string | null;
          file_type: string | null;
          file_size: number | null;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          subject_id: string;
          title: string;
          description?: string | null;
          file_url: string;
          file_name?: string | null;
          file_type?: string | null;
          file_size?: number | null;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          subject_id?: string;
          title?: string;
          description?: string | null;
          file_url?: string;
          file_name?: string | null;
          file_type?: string | null;
          file_size?: number | null;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'materials_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subjects';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'materials_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['firebase_uid'];
          },
        ];
      };
      bookmarks: {
        Row: {
          id: string;
          firebase_uid: string;
          material_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          firebase_uid: string;
          material_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          firebase_uid?: string;
          material_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bookmarks_firebase_uid_fkey';
            columns: ['firebase_uid'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['firebase_uid'];
          },
          {
            foreignKeyName: 'bookmarks_material_id_fkey';
            columns: ['material_id'];
            isOneToOne: false;
            referencedRelation: 'materials';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      user_role: UserRole;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
