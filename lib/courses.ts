import { supabase } from '@/lib/supabase';
import type { Course } from '@/types/database';

export const FACULTY_INVITE_CODE_KEY = 'faculty_invite_code';
export const DEFAULT_FACULTY_INVITE_CODE = 'FACULTY2026';

export async function fetchCourses(): Promise<Course[]> {
  const { data, error } = await supabase
    .from('courses')
    .select('id, code, name, description, created_by, created_at')
    .order('code', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data as Course[] | null) ?? [];
}

export async function fetchFacultyCourseIds(facultyUid: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('faculty_courses')
    .select('course_id')
    .eq('faculty_uid', facultyUid);

  if (error) {
    throw new Error(error.message);
  }

  return ((data as { course_id: string }[] | null) ?? []).map((row) => row.course_id);
}

export async function joinCourseGroup(facultyUid: string, courseId: string): Promise<void> {
  const { error } = await supabase.from('faculty_courses').insert({
    faculty_uid: facultyUid,
    course_id: courseId,
  });

  if (error && error.code !== '23505') {
    throw new Error(error.message);
  }
}

export async function leaveCourseGroup(facultyUid: string, courseId: string): Promise<void> {
  const { error } = await supabase
    .from('faculty_courses')
    .delete()
    .eq('faculty_uid', facultyUid)
    .eq('course_id', courseId);

  if (error) {
    throw new Error(error.message);
  }
}

export interface CreateCourseInput {
  code: string;
  name: string;
  description?: string | null;
  createdBy?: string | null;
  autoJoin?: boolean;
}

export async function createCourseGroup({
  code,
  name,
  description,
  createdBy = null,
  autoJoin = false,
}: CreateCourseInput): Promise<Course> {
  const normalizedCode = code.trim().toUpperCase();
  const normalizedName = name.trim();

  if (!normalizedCode || !normalizedName) {
    throw new Error('Course code and name are required.');
  }

  const { data, error } = await supabase
    .from('courses')
    .insert({
      code: normalizedCode,
      name: normalizedName,
      description: description?.trim() ? description.trim() : null,
      created_by: createdBy,
    })
    .select('id, code, name, description, created_by, created_at')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  const created = data as Course;
  if (autoJoin && createdBy) {
    await joinCourseGroup(createdBy, created.id);
  }
  return created;
}

export async function getFacultyInviteCode(): Promise<string> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', FACULTY_INVITE_CODE_KEY)
      .maybeSingle();

    if (error || !data || !data.value?.trim()) {
      return DEFAULT_FACULTY_INVITE_CODE;
    }

    return data.value.trim();
  } catch {
    return DEFAULT_FACULTY_INVITE_CODE;
  }
}

export async function updateFacultyInviteCode(newCode: string): Promise<string> {
  const trimmed = newCode.trim().toUpperCase();
  if (trimmed.length < 4) {
    throw new Error('Faculty access code must be at least 4 characters long.');
  }

  const { error } = await supabase.from('app_settings').upsert(
    {
      key: FACULTY_INVITE_CODE_KEY,
      value: trimmed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );

  if (error) {
    throw new Error(error.message);
  }

  return trimmed;
}
