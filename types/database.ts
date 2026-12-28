export type UserRole = 'student' | 'faculty' | 'admin';

export type MaterialCategory =
  | 'notes'
  | 'lab_manual'
  | 'question_paper'
  | 'syllabus'
  | 'slides';

export interface Course {
  id: string;
  code: string;
  name: string;
  description: string | null;
  created_by: string | null;
  created_at?: string;
}

export interface FacultyCourse {
  id: string;
  faculty_uid: string;
  course_id: string;
  created_at?: string;
}

export interface AppSetting {
  key: string;
  value: string;
  updated_at?: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  sort_order: number;
}

export interface Batch {
  id: string;
  year_id: string;
  name: string;
}

export interface Profile {
  firebase_uid: string;
  email: string;
  full_name: string;
  role: UserRole;
  course_id: string | null;
  year_id: string | null;
  batch_id: string | null;
  created_at?: string;
}

export interface Subject {
  id: string;
  course_id: string | null;
  year_id: string;
  batch_id: string | null;
  code: string;
  name: string;
  faculty_uid: string | null;
  created_at?: string;
}

export interface Material {
  id: string;
  subject_id: string;
  uploaded_by: string;
  title: string;
  description: string | null;
  category: MaterialCategory;
  unit_number: number | null;
  file_url: string;
  file_path: string;
  file_name: string;
  file_type: string | null;
  file_size_bytes: number | null;
  download_count: number;
  is_pinned: boolean;
  created_at?: string;
}

export interface Bookmark {
  id: string;
  user_uid: string;
  material_id: string;
  created_at?: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  course_id: string | null;
  year_id: string | null;
  batch_id: string | null;
  subject_id: string | null;
  material_id: string | null;
  created_by: string;
  created_at: string;
}

export type SubjectSummary = Pick<
  Subject,
  'id' | 'course_id' | 'year_id' | 'batch_id' | 'code' | 'name'
>;

export interface MaterialWithSubject extends Material {
  subjects?: SubjectSummary | null;
}

export interface BookmarkWithMaterial extends Bookmark {
  materials: MaterialWithSubject | null;
}

export type Database = {
  public: {
    Tables: {
      courses: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          description?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          description?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      faculty_courses: {
        Row: {
          id: string;
          faculty_uid: string;
          course_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          faculty_uid: string;
          course_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          faculty_uid?: string;
          course_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'faculty_courses_faculty_uid_fkey';
            columns: ['faculty_uid'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['firebase_uid'];
          },
          {
            foreignKeyName: 'faculty_courses_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
        ];
      };
      app_settings: {
        Row: {
          key: string;
          value: string;
          updated_at: string;
        };
        Insert: {
          key: string;
          value: string;
          updated_at?: string;
        };
        Update: {
          key?: string;
          value?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      academic_years: {
        Row: {
          id: string;
          name: string;
          sort_order: number;
        };
        Insert: {
          id?: string;
          name: string;
          sort_order?: number;
        };
        Update: {
          id?: string;
          name?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      batches: {
        Row: {
          id: string;
          year_id: string;
          name: string;
        };
        Insert: {
          id?: string;
          year_id: string;
          name: string;
        };
        Update: {
          id?: string;
          year_id?: string;
          name?: string;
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
          course_id: string | null;
          year_id: string | null;
          batch_id: string | null;
          created_at: string;
        };
        Insert: {
          firebase_uid: string;
          email: string;
          full_name: string;
          role: UserRole;
          course_id?: string | null;
          year_id?: string | null;
          batch_id?: string | null;
          created_at?: string;
        };
        Update: {
          firebase_uid?: string;
          email?: string;
          full_name?: string;
          role?: UserRole;
          course_id?: string | null;
          year_id?: string | null;
          batch_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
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
          course_id: string | null;
          year_id: string;
          batch_id: string | null;
          code: string;
          name: string;
          faculty_uid: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          course_id?: string | null;
          year_id: string;
          batch_id?: string | null;
          code: string;
          name: string;
          faculty_uid?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string | null;
          year_id?: string;
          batch_id?: string | null;
          code?: string;
          name?: string;
          faculty_uid?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'subjects_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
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
          uploaded_by: string;
          title: string;
          description: string | null;
          category: MaterialCategory;
          unit_number: number | null;
          file_url: string;
          file_path: string;
          file_name: string;
          file_type: string | null;
          file_size_bytes: number | null;
          download_count: number;
          is_pinned: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          subject_id: string;
          uploaded_by: string;
          title: string;
          description?: string | null;
          category: MaterialCategory;
          unit_number?: number | null;
          file_url: string;
          file_path: string;
          file_name: string;
          file_type?: string | null;
          file_size_bytes?: number | null;
          download_count?: number;
          is_pinned?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          subject_id?: string;
          uploaded_by?: string;
          title?: string;
          description?: string | null;
          category?: MaterialCategory;
          unit_number?: number | null;
          file_url?: string;
          file_path?: string;
          file_name?: string;
          file_type?: string | null;
          file_size_bytes?: number | null;
          download_count?: number;
          is_pinned?: boolean;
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
          user_uid: string;
          material_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_uid: string;
          material_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_uid?: string;
          material_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bookmarks_user_uid_fkey';
            columns: ['user_uid'];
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
      notifications: {
        Row: {
          id: string;
          title: string;
          body: string;
          course_id: string | null;
          year_id: string | null;
          batch_id: string | null;
          subject_id: string | null;
          material_id: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          course_id?: string | null;
          year_id?: string | null;
          batch_id?: string | null;
          subject_id?: string | null;
          material_id?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          body?: string;
          course_id?: string | null;
          year_id?: string | null;
          batch_id?: string | null;
          subject_id?: string | null;
          material_id?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_course_id_fkey';
            columns: ['course_id'];
            isOneToOne: false;
            referencedRelation: 'courses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_year_id_fkey';
            columns: ['year_id'];
            isOneToOne: false;
            referencedRelation: 'academic_years';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'batches';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subjects';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_material_id_fkey';
            columns: ['material_id'];
            isOneToOne: false;
            referencedRelation: 'materials';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['firebase_uid'];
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
      material_category: MaterialCategory;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
