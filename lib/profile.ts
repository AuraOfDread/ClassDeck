import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

import type { AppPalette } from '@/constants/Colors';
import type { Profile, UserRole } from '@/types/database';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function isProfileComplete(profile: Profile | null): boolean {
  if (!profile) {
    return false;
  }
  if (!profile.full_name || profile.full_name.trim().length === 0) {
    return false;
  }
  if (profile.role === 'student') {
    return Boolean(profile.course_id && profile.year_id && profile.batch_id);
  }
  return true;
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'faculty':
      return 'Faculty';
    case 'admin':
      return 'Admin';
    case 'student':
    default:
      return 'Student';
  }
}

export function getRoleDescription(role: UserRole): string {
  switch (role) {
    case 'faculty':
      return 'Upload and organize study materials';
    case 'admin':
      return 'Full access for demo testing';
    case 'student':
    default:
      return 'Browse notes by year & batch';
  }
}

export function getRoleMeta(
  role: UserRole,
  palette: AppPalette
): { label: string; color: string; bg: string; icon: IconName } {
  switch (role) {
    case 'faculty':
      return {
        label: 'Faculty',
        color: palette.roleFaculty,
        bg: palette.roleFacultySoft,
        icon: 'easel-outline',
      };
    case 'admin':
      return {
        label: 'Admin',
        color: palette.roleAdmin,
        bg: palette.roleAdminSoft,
        icon: 'shield-checkmark-outline',
      };
    case 'student':
    default:
      return {
        label: 'Student',
        color: palette.roleStudent,
        bg: palette.roleStudentSoft,
        icon: 'school-outline',
      };
  }
}

export function getInitials(nameOrEmail: string): string {
  const cleaned = nameOrEmail.trim();
  if (!cleaned) {
    return 'CD';
  }
  const base = cleaned.includes('@') ? cleaned.split('@')[0] : cleaned;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}
