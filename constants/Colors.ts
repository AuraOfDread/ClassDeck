export type AppPalette = {
  text: string;
  textSecondary: string;
  textMuted: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  roleStudent: string;
  roleStudentSoft: string;
  roleFaculty: string;
  roleFacultySoft: string;
  roleAdmin: string;
  roleAdminSoft: string;
  tint: string;
  tabBar: string;
  tabIconDefault: string;
  tabIconSelected: string;
  shadow: string;
};

const light: AppPalette = {
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  background: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceMuted: '#ECF0F7',
  border: '#DCE3EE',
  borderStrong: '#C6D0E0',
  primary: '#254EDA',
  primaryPressed: '#1D3FB3',
  primarySoft: '#E8EEFF',
  primaryText: '#FFFFFF',
  accent: '#0F766E',
  accentSoft: '#E4F5F3',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  roleStudent: '#254EDA',
  roleStudentSoft: '#E8EEFF',
  roleFaculty: '#0F766E',
  roleFacultySoft: '#E4F5F3',
  roleAdmin: '#6D28D9',
  roleAdminSoft: '#F1EBFF',
  tint: '#254EDA',
  tabBar: '#FFFFFF',
  tabIconDefault: '#64748B',
  tabIconSelected: '#254EDA',
  shadow: '#0F172A',
};

const dark: AppPalette = {
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  background: '#0A1020',
  surface: '#121B30',
  surfaceMuted: '#1A2540',
  border: '#24314F',
  borderStrong: '#33456D',
  primary: '#6D8EFF',
  primaryPressed: '#5579FA',
  primarySoft: '#1B2A54',
  primaryText: '#0A1020',
  accent: '#2DD4BF',
  accentSoft: '#103235',
  warning: '#FBBF24',
  warningSoft: '#3A2C10',
  danger: '#F87171',
  dangerSoft: '#3B1B22',
  roleStudent: '#88A3FF',
  roleStudentSoft: '#1B2A54',
  roleFaculty: '#2DD4BF',
  roleFacultySoft: '#103235',
  roleAdmin: '#C4B5FD',
  roleAdminSoft: '#2A1F4E',
  tint: '#6D8EFF',
  tabBar: '#0E1629',
  tabIconDefault: '#7C8BA6',
  tabIconSelected: '#6D8EFF',
  shadow: '#000000',
};

const Colors = {
  light,
  dark,
};

export default Colors;
