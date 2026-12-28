import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AcademicPicker } from '@/components/AcademicPicker';
import {
  FormInput,
  InlineBanner,
  PrimaryButton,
  RoleBadge,
  usePalette,
} from '@/components/AcademicUI';
import { MaterialCard } from '@/components/MaterialCard';
import { useAuth } from '@/context/AuthContext';
import { useBookmarks } from '@/context/BookmarksContext';
import { useNotifications } from '@/context/NotificationsContext';
import { fetchCourses, fetchFacultyCourseIds } from '@/lib/courses';
import { getCachedMaterialIds, openOrDownloadMaterial } from '@/lib/fileCache';
import {
  MATERIAL_CATEGORIES,
  confirmAction,
  formatFileSize,
  getCategoryMeta,
  getFileTypeLabel,
} from '@/lib/format';
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MATERIAL_SELECT_COLUMNS,
  MAX_UPLOAD_SIZE_LABEL,
  deleteMaterial,
  sortMaterialsPinnedFirst,
  toggleMaterialPin,
  updateMaterialMetadata,
  uploadMaterial,
  validateFileSizeLimit,
} from '@/lib/materials';
import { supabase } from '@/lib/supabase';
import type {
  AcademicYear,
  Batch,
  Course,
  Material,
  MaterialCategory,
  MaterialWithSubject,
  Subject,
} from '@/types/database';

type UploadTab = 'upload' | 'manage';

export default function UploadScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { profile } = useAuth();
  const { isBookmarked, togglingIds, toggleBookmark } = useBookmarks();
  const { refreshUnreadCount } = useNotifications();

  const role = profile?.role ?? 'student';
  const canUpload = role === 'faculty' || role === 'admin';
  const isFaculty = role === 'faculty';
  const isAdmin = role === 'admin';

  const [activeTab, setActiveTab] = useState<UploadTab>('upload');

  // Shared lookup state
  const [courses, setCourses] = useState<Course[]>([]);
  const [joinedCourseIds, setJoinedCourseIds] = useState<string[]>([]);
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  // Upload form state
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedYearId, setSelectedYearId] = useState<string | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('notes');
  const [unitText, setUnitText] = useState('');
  const [pickedAsset, setPickedAsset] = useState<DocumentPicker.DocumentPickerAsset | null>(null);

  const [loadingLookups, setLoadingLookups] = useState(false);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [lookupsError, setLookupsError] = useState<string | null>(null);
  const [subjectsError, setSubjectsError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<{
    message: string;
    subjectId: string;
  } | null>(null);

  // Quick "+ New Subject" modal state
  const [showNewSubjectModal, setShowNewSubjectModal] = useState(false);
  const [subjModalCourseId, setSubjModalCourseId] = useState<string | null>(null);
  const [subjModalYearId, setSubjModalYearId] = useState<string | null>(null);
  const [subjModalBatchId, setSubjModalBatchId] = useState<string | null>(null);
  const [subjModalCode, setSubjModalCode] = useState('');
  const [subjModalName, setSubjModalName] = useState('');
  const [subjModalError, setSubjModalError] = useState<string | null>(null);
  const [creatingSubject, setCreatingSubject] = useState(false);

  // My Uploads state
  const [myUploads, setMyUploads] = useState<MaterialWithSubject[]>([]);
  const [loadingUploads, setLoadingUploads] = useState(false);
  const [refreshingUploads, setRefreshingUploads] = useState(false);
  const [uploadsError, setUploadsError] = useState<string | null>(null);
  const [manageBanner, setManageBanner] = useState<{
    tone: 'error' | 'success';
    message: string;
  } | null>(null);
  const [cachedIds, setCachedIds] = useState<Set<string>>(() => new Set());
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Edit material modal state
  const [editingMaterial, setEditingMaterial] = useState<MaterialWithSubject | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<MaterialCategory>('notes');
  const [editUnitText, setEditUnitText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadLookups = useCallback(async () => {
    if (!canUpload || !profile) {
      return;
    }
    setLoadingLookups(true);
    setLookupsError(null);
    try {
      const [coursesList, facultyCourseIds, yearsRes, batchesRes] = await Promise.all([
        fetchCourses(),
        profile.role === 'faculty'
          ? fetchFacultyCourseIds(profile.firebase_uid)
          : Promise.resolve([] as string[]),
        supabase
          .from('academic_years')
          .select('id, name, sort_order')
          .order('sort_order', { ascending: true })
          .order('name', { ascending: true }),
        supabase.from('batches').select('id, year_id, name').order('name', { ascending: true }),
      ]);

      if (yearsRes.error) throw new Error(yearsRes.error.message);
      if (batchesRes.error) throw new Error(batchesRes.error.message);

      setCourses(coursesList);
      setJoinedCourseIds(facultyCourseIds);
      setYears((yearsRes.data as AcademicYear[] | null) ?? []);
      setBatches((batchesRes.data as Batch[] | null) ?? []);

      if (profile.role === 'faculty' && facultyCourseIds.length > 0) {
        setSelectedCourseId((prev) =>
          prev && coursesList.some((c) => c.id === prev) ? prev : facultyCourseIds[0]
        );
      } else {
        setSelectedCourseId((prev) =>
          prev && coursesList.some((c) => c.id === prev) ? prev : (coursesList[0]?.id ?? null)
        );
      }
    } catch (err) {
      setLookupsError(err instanceof Error ? err.message : 'Unable to load courses and years.');
    } finally {
      setLoadingLookups(false);
    }
  }, [canUpload, profile]);

  const loadSubjects = useCallback(
    async (courseId: string, yearId: string) => {
      if (!canUpload) {
        return;
      }
      setLoadingSubjects(true);
      setSubjectsError(null);
      try {
        const { data, error } = await supabase
          .from('subjects')
          .select('id, course_id, year_id, batch_id, code, name, faculty_uid, created_at')
          .eq('course_id', courseId)
          .eq('year_id', yearId)
          .order('code', { ascending: true });

        if (error) throw new Error(error.message);

        const list = (data as Subject[] | null) ?? [];
        setSubjects(list);
        setSelectedSubjectId((prev) => (prev && list.some((s) => s.id === prev) ? prev : null));
      } catch (err) {
        setSubjectsError(err instanceof Error ? err.message : 'Unable to load subjects.');
        setSubjects([]);
      } finally {
        setLoadingSubjects(false);
      }
    },
    [canUpload]
  );

  const loadMyUploads = useCallback(
    async (isRefresh = false) => {
      if (!canUpload || !profile) {
        return;
      }
      if (isRefresh) {
        setRefreshingUploads(true);
      } else {
        setLoadingUploads(true);
      }
      setUploadsError(null);

      try {
        let query = supabase
          .from('materials')
          .select(
            `${MATERIAL_SELECT_COLUMNS}, subjects ( id, course_id, year_id, batch_id, code, name )`
          )
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false });

        if (!isAdmin) {
          query = query.eq('uploaded_by', profile.firebase_uid);
        }

        const { data, error } = await query;
        if (error) throw new Error(error.message);

        const rows = sortMaterialsPinnedFirst((data as MaterialWithSubject[] | null) ?? []);
        setMyUploads(rows);
        setCachedIds(getCachedMaterialIds(rows));
      } catch (err) {
        setUploadsError(err instanceof Error ? err.message : 'Unable to load uploads.');
      } finally {
        setLoadingUploads(false);
        setRefreshingUploads(false);
      }
    },
    [canUpload, isAdmin, profile]
  );

  useFocusEffect(
    useCallback(() => {
      if (canUpload) {
        loadLookups();
        loadMyUploads(false);
      }
    }, [canUpload, loadLookups, loadMyUploads])
  );

  useEffect(() => {
    if (!canUpload || !selectedCourseId || !selectedYearId) {
      setSubjects([]);
      setSubjectsError(null);
      return;
    }
    loadSubjects(selectedCourseId, selectedYearId);
  }, [canUpload, loadSubjects, selectedCourseId, selectedYearId]);

  const joinedCourseSet = useMemo(() => new Set(joinedCourseIds), [joinedCourseIds]);

  const visibleCourses = useMemo(() => {
    if (isAdmin || showAllCourses || joinedCourseIds.length === 0) {
      return courses;
    }
    return courses.filter((c) => joinedCourseSet.has(c.id));
  }, [courses, isAdmin, joinedCourseIds.length, joinedCourseSet, showAllCourses]);

  const manageableCourses = useMemo(() => {
    if (isAdmin) return courses;
    return courses.filter((c) => joinedCourseSet.has(c.id));
  }, [courses, isAdmin, joinedCourseSet]);

  const modalBatches = useMemo(
    () => (subjModalYearId ? batches.filter((b) => b.year_id === subjModalYearId) : []),
    [batches, subjModalYearId]
  );

  const handleSelectCourse = (courseId: string) => {
    setFormError(null);
    setSelectedCourseId(courseId);
    setSelectedSubjectId(null);
  };

  const handleSelectYear = (yearId: string) => {
    setFormError(null);
    setSelectedYearId(yearId);
    setSelectedSubjectId(null);
  };

  const handlePickDocument = async () => {
    setFormError(null);
    setFormSuccess(null);

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ALLOWED_DOCUMENT_MIME_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
        base64: false,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      const sizeError = validateFileSizeLimit(asset.size);
      if (sizeError) {
        setPickedAsset(null);
        setFormError(sizeError);
        return;
      }

      setPickedAsset(asset);

      if (!title.trim()) {
        const nameWithoutExt = asset.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (nameWithoutExt) {
          setTitle(nameWithoutExt);
        }
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to open file picker.');
    }
  };

  const handleUploadSubmit = async () => {
    if (!profile) return;
    setFormError(null);
    setFormSuccess(null);

    if (!selectedCourseId) {
      setFormError('Please select a course group.');
      return;
    }
    if (!selectedYearId) {
      setFormError('Please select an academic year.');
      return;
    }
    if (!selectedSubjectId) {
      setFormError('Please select a subject (or create one with + New Subject).');
      return;
    }
    if (!title.trim()) {
      setFormError('Please enter a title for this study material.');
      return;
    }

    let parsedUnit: number | null = null;
    if (unitText.trim().length > 0) {
      const num = Number(unitText.trim());
      if (!Number.isInteger(num) || num < 1 || num > 99) {
        setFormError('Unit number must be a whole number between 1 and 99.');
        return;
      }
      parsedUnit = num;
    }

    if (!pickedAsset) {
      setFormError('Please pick a file (PDF, PPTX, DOCX, PNG, or JPG) to upload.');
      return;
    }

    const sizeError = validateFileSizeLimit(pickedAsset.size);
    if (sizeError) {
      setFormError(sizeError);
      return;
    }

    setUploading(true);
    setUploadStage('Preparing file...');
    try {
      const uploaded = await uploadMaterial({
        subjectId: selectedSubjectId,
        uploadedBy: profile.firebase_uid,
        title: title.trim(),
        description: description.trim() || null,
        category,
        unitNumber: parsedUnit,
        asset: pickedAsset,
        onProgress: setUploadStage,
      });

      setFormSuccess({
        message: `"${uploaded.title}" uploaded successfully!`,
        subjectId: uploaded.subject_id,
      });
      setTitle('');
      setDescription('');
      setUnitText('');
      setPickedAsset(null);
      await Promise.all([loadMyUploads(false), refreshUnreadCount()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      setUploadStage(null);
    }
  };

  const openNewSubjectModal = () => {
    setSubjModalError(null);
    const defaultCourse =
      (selectedCourseId && manageableCourses.some((c) => c.id === selectedCourseId)
        ? selectedCourseId
        : manageableCourses[0]?.id) ?? null;
    setSubjModalCourseId(defaultCourse);
    setSubjModalYearId(selectedYearId ?? years[0]?.id ?? null);
    setSubjModalBatchId(null);
    setSubjModalCode('');
    setSubjModalName('');
    setShowNewSubjectModal(true);
  };

  const handleCreateSubject = async () => {
    if (!profile) return;
    setSubjModalError(null);

    if (!subjModalCourseId) {
      setSubjModalError('Please choose a course group you have joined.');
      return;
    }
    if (!subjModalYearId) {
      setSubjModalError('Please select an academic year.');
      return;
    }
    const code = subjModalCode.trim().toUpperCase();
    const name = subjModalName.trim();
    if (!code || !name) {
      setSubjModalError('Subject code and name are required.');
      return;
    }

    setCreatingSubject(true);
    try {
      const { data, error } = await supabase
        .from('subjects')
        .insert({
          course_id: subjModalCourseId,
          year_id: subjModalYearId,
          batch_id: subjModalBatchId,
          code,
          name,
          faculty_uid: profile.firebase_uid,
        })
        .select('id, course_id, year_id, batch_id, code, name, faculty_uid, created_at')
        .single();

      if (error) throw new Error(error.message);

      const created = data as Subject;
      setShowNewSubjectModal(false);
      setSelectedCourseId(subjModalCourseId);
      setSelectedYearId(subjModalYearId);
      await loadSubjects(subjModalCourseId, subjModalYearId);
      setSelectedSubjectId(created.id);
      setFormSuccess({
        message: `Subject ${created.code} · ${created.name} created and selected!`,
        subjectId: created.id,
      });
    } catch (err) {
      setSubjModalError(err instanceof Error ? err.message : 'Could not create subject.');
    } finally {
      setCreatingSubject(false);
    }
  };

  const handleToggleBookmark = async (materialId: string) => {
    setManageBanner(null);
    const res = await toggleBookmark(materialId);
    if (res.error) {
      setManageBanner({ tone: 'error', message: res.error });
    }
  };

  const handleTogglePin = async (material: MaterialWithSubject) => {
    setManageBanner(null);
    setPinningId(material.id);
    try {
      const nextPinned = !material.is_pinned;
      await toggleMaterialPin(material.id, nextPinned);
      setMyUploads((prev) =>
        sortMaterialsPinnedFirst(
          prev.map((item) =>
            item.id === material.id ? { ...item, is_pinned: nextPinned } : item
          )
        )
      );
      setManageBanner({
        tone: 'success',
        message: nextPinned
          ? `"${material.title}" pinned to top.`
          : `"${material.title}" unpinned.`,
      });
    } catch (err) {
      setManageBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update pin status.',
      });
    } finally {
      setPinningId(null);
    }
  };

  const handleOpenMaterial = async (material: Material) => {
    setManageBanner(null);
    setOpeningId(material.id);
    try {
      const result = await openOrDownloadMaterial(material);
      if (result.cached) {
        setCachedIds((prev) => {
          const next = new Set(prev);
          next.add(material.id);
          return next;
        });
      }
      if (result.incremented) {
        setMyUploads((prev) =>
          prev.map((item) =>
            item.id === material.id
              ? {
                  ...item,
                  download_count:
                    result.downloadCount !== null
                      ? result.downloadCount
                      : (item.download_count ?? 0) + 1,
                }
              : item
          )
        );
      }
    } catch (err) {
      setManageBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to open material.',
      });
    } finally {
      setOpeningId(null);
    }
  };

  const openEditModal = (material: MaterialWithSubject) => {
    setManageBanner(null);
    setEditError(null);
    setEditingMaterial(material);
    setEditTitle(material.title);
    setEditDescription(material.description ?? '');
    setEditCategory(material.category);
    setEditUnitText(
      material.unit_number !== null && material.unit_number !== undefined
        ? String(material.unit_number)
        : ''
    );
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setEditingMaterial(null);
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editingMaterial) return;
    setEditError(null);

    if (!editTitle.trim()) {
      setEditError('Title is required.');
      return;
    }

    let parsedUnit: number | null = null;
    if (editUnitText.trim().length > 0) {
      const num = Number(editUnitText.trim());
      if (!Number.isInteger(num) || num < 1 || num > 99) {
        setEditError('Unit number must be a whole number between 1 and 99.');
        return;
      }
      parsedUnit = num;
    }

    setSavingEdit(true);
    try {
      const updated = await updateMaterialMetadata({
        id: editingMaterial.id,
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        category: editCategory,
        unitNumber: parsedUnit,
      });

      setMyUploads((prev) =>
        sortMaterialsPinnedFirst(
          prev.map((item) =>
            item.id === updated.id ? { ...updated, subjects: item.subjects } : item
          )
        )
      );
      setEditingMaterial(null);
      setManageBanner({ tone: 'success', message: `Updated "${updated.title}".` });
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not update material.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (material: MaterialWithSubject) => {
    const confirmed = await confirmAction(
      'Delete material?',
      `Remove "${material.title}" from Supabase Storage and the database? This cannot be undone.`,
      'Delete'
    );
    if (!confirmed) return;

    setManageBanner(null);
    setDeletingId(material.id);
    try {
      await deleteMaterial(material);
      setMyUploads((prev) => prev.filter((item) => item.id !== material.id));
      setCachedIds((prev) => {
        const next = new Set(prev);
        next.delete(material.id);
        return next;
      });
      setManageBanner({ tone: 'success', message: `"${material.title}" deleted.` });
    } catch (err) {
      setManageBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not delete material.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (!canUpload) {
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.restrictedScroll}>
        <View
          style={[
            styles.restrictedCard,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={[styles.restrictedIcon, { backgroundColor: palette.dangerSoft }]}>
            <Ionicons name="lock-closed-outline" size={28} color={palette.danger} />
          </View>
          <Text style={[styles.restrictedTitle, { color: palette.text }]}>
            Faculty &amp; Admin Only
          </Text>
          <Text style={[styles.restrictedDesc, { color: palette.textSecondary }]}>
            Uploading and managing study materials is restricted to faculty and administrator
            accounts.
          </Text>
          <View style={styles.fullWidth}>
            <PrimaryButton
              label="Return to Dashboard"
              icon="grid-outline"
              onPress={() => router.replace('/(tabs)' as Href)}
            />
          </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        activeTab === 'manage' ? (
          <RefreshControl
            refreshing={refreshingUploads}
            onRefresh={() => loadMyUploads(true)}
            tintColor={palette.primary}
            colors={[palette.primary]}
          />
        ) : undefined
      }>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.pageTitle, { color: palette.text }]}>Content Studio</Text>
            <Text style={[styles.pageSubtitle, { color: palette.textSecondary }]}>
              {isAdmin
                ? 'Upload files, pin exam-important notes, and manage all materials.'
                : 'Publish study materials and create subjects inside your Course Groups.'}
            </Text>
          </View>
          <RoleBadge role={role} />
        </View>

        <View
          style={[
            styles.segmentedControl,
            { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
          ]}>
          <Pressable
            onPress={() => setActiveTab('upload')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'upload' }}
            style={[
              styles.segmentBtn,
              activeTab === 'upload' && {
                backgroundColor: palette.surface,
                shadowColor: palette.shadow,
              },
            ]}>
            <Ionicons
              name="cloud-upload-outline"
              size={16}
              color={activeTab === 'upload' ? palette.primary : palette.textMuted}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeTab === 'upload' ? palette.text : palette.textMuted },
              ]}>
              Upload Material
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('manage')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'manage' }}
            style={[
              styles.segmentBtn,
              activeTab === 'manage' && {
                backgroundColor: palette.surface,
                shadowColor: palette.shadow,
              },
            ]}>
            <Ionicons
              name="folder-open-outline"
              size={16}
              color={activeTab === 'manage' ? palette.primary : palette.textMuted}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeTab === 'manage' ? palette.text : palette.textMuted },
              ]}>
              {isAdmin ? `All Uploads (${myUploads.length})` : `My Uploads (${myUploads.length})`}
            </Text>
          </Pressable>
        </View>

        {activeTab === 'upload' ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            {formError ? <InlineBanner tone="error" message={formError} /> : null}
            {formSuccess ? (
              <View style={styles.successBlock}>
                <InlineBanner tone="success" message={formSuccess.message} />
                <View style={styles.successActions}>
                  <View style={styles.flex}>
                    <PrimaryButton
                      label="View Subject"
                      icon="open-outline"
                      variant="secondary"
                      onPress={() =>
                        router.push({
                          pathname: '/subject/[id]',
                          params: { id: formSuccess.subjectId },
                        } as unknown as Href)
                      }
                    />
                  </View>
                  <View style={styles.flex}>
                    <PrimaryButton
                      label={isAdmin ? 'All Uploads' : 'My Uploads'}
                      icon="folder-open-outline"
                      variant="secondary"
                      onPress={() => setActiveTab('manage')}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            {isFaculty && joinedCourseIds.length === 0 ? (
              <View style={styles.noticeWrap}>
                <InlineBanner
                  tone="info"
                  message="Join a Course Group in Profile to filter your courses here and create new subjects inside your department."
                />
                <PrimaryButton
                  label="Open Profile to Join Course Groups"
                  icon="people-outline"
                  variant="secondary"
                  onPress={() => router.push('/(tabs)/profile' as Href)}
                />
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Course group *
                </Text>
                {isFaculty && joinedCourseIds.length > 0 && courses.length > joinedCourseIds.length ? (
                  <Pressable onPress={() => setShowAllCourses((prev) => !prev)} hitSlop={6}>
                    <Text style={[styles.inlineLink, { color: palette.primary }]}>
                      {showAllCourses ? 'Only My Groups' : 'Show All Courses'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              <AcademicPicker
                label=""
                options={visibleCourses.map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` }))}
                selectedId={selectedCourseId}
                onSelect={handleSelectCourse}
                loading={loadingLookups}
                error={lookupsError}
                onRetry={loadLookups}
                emptyText="No course groups available yet."
                disabled={uploading}
              />
            </View>

            <AcademicPicker
              label="Academic year *"
              options={years.map((y) => ({ id: y.id, label: y.name }))}
              selectedId={selectedYearId}
              onSelect={handleSelectYear}
              loading={loadingLookups}
              error={lookupsError}
              onRetry={loadLookups}
              emptyText="No academic years found."
              disabled={uploading}
            />

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Subject *
                </Text>
                {manageableCourses.length > 0 ? (
                  <Pressable
                    onPress={openNewSubjectModal}
                    disabled={uploading}
                    style={[styles.newSubjectBtn, { backgroundColor: palette.primarySoft }]}>
                    <Ionicons name="add" size={14} color={palette.primary} />
                    <Text style={[styles.newSubjectBtnText, { color: palette.primary }]}>
                      New Subject
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              <AcademicPicker
                label=""
                options={subjects.map((s) => ({ id: s.id, label: `${s.code} · ${s.name}` }))}
                selectedId={selectedSubjectId}
                onSelect={(id) => {
                  setFormError(null);
                  setSelectedSubjectId(id);
                }}
                loading={loadingSubjects}
                error={subjectsError}
                onRetry={() => {
                  if (selectedCourseId && selectedYearId) {
                    loadSubjects(selectedCourseId, selectedYearId);
                  }
                }}
                emptyText={
                  selectedCourseId && selectedYearId
                    ? 'No subjects found for this course & year. Tap + New Subject to add one.'
                    : 'Select a course group and academic year first.'
                }
                disabled={uploading || !selectedCourseId || !selectedYearId}
              />
            </View>

            <FormInput
              label="Title *"
              icon="text-outline"
              placeholder="e.g., Unit 2 Relational Algebra Notes"
              value={title}
              onChangeText={(val) => {
                setFormError(null);
                setTitle(val);
              }}
              editable={!uploading}
            />

            <FormInput
              label="Description (optional)"
              placeholder="Brief summary of topics covered or instructions..."
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={styles.multilineInput}
              editable={!uploading}
            />

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Category *</Text>
              <View style={styles.categoryGrid}>
                {MATERIAL_CATEGORIES.map((item) => {
                  const meta = getCategoryMeta(item.value, palette);
                  const selected = category === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      disabled={uploading}
                      onPress={() => setCategory(item.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      style={[
                        styles.categoryChip,
                        {
                          backgroundColor: selected ? meta.bg : palette.background,
                          borderColor: selected ? meta.color : palette.border,
                        },
                      ]}>
                      <Ionicons
                        name={meta.icon}
                        size={15}
                        color={selected ? meta.color : palette.textMuted}
                      />
                      <Text
                        style={[
                          styles.categoryChipText,
                          { color: selected ? meta.color : palette.textSecondary },
                        ]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <FormInput
              label="Unit number (optional)"
              icon="layers-outline"
              placeholder="e.g., 1, 2, 3..."
              value={unitText}
              onChangeText={(val) => setUnitText(val.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              maxLength={2}
              editable={!uploading}
            />

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Study material file *
              </Text>
              <Text style={[styles.fileHint, { color: palette.textMuted }]}>
                Supported: PDF, PPTX, DOCX, PNG, JPG · Max size {MAX_UPLOAD_SIZE_LABEL}
              </Text>

              {pickedAsset ? (
                <View
                  style={[
                    styles.pickedFileCard,
                    { backgroundColor: palette.background, borderColor: palette.primary },
                  ]}>
                  <View style={[styles.pickedTypeBadge, { backgroundColor: palette.primarySoft }]}>
                    <Text style={[styles.pickedTypeText, { color: palette.primary }]}>
                      {getFileTypeLabel(pickedAsset.mimeType, pickedAsset.name)}
                    </Text>
                  </View>
                  <View style={styles.pickedInfo}>
                    <Text style={[styles.pickedName, { color: palette.text }]} numberOfLines={1}>
                      {pickedAsset.name}
                    </Text>
                    <Text style={[styles.pickedSize, { color: palette.textMuted }]}>
                      {formatFileSize(pickedAsset.size ?? null)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={handlePickDocument}
                    disabled={uploading}
                    hitSlop={6}
                    style={[styles.smallBtn, { backgroundColor: palette.surfaceMuted }]}>
                    <Text style={[styles.smallBtnText, { color: palette.text }]}>Replace</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setPickedAsset(null)}
                    disabled={uploading}
                    hitSlop={6}
                    accessibilityLabel="Remove selected file">
                    <Ionicons name="close-circle" size={22} color={palette.textMuted} />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={handlePickDocument}
                  disabled={uploading}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.pickerDropzone,
                    {
                      backgroundColor: palette.background,
                      borderColor: palette.borderStrong,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}>
                  <View style={[styles.dropzoneIcon, { backgroundColor: palette.primarySoft }]}>
                    <Ionicons name="attach-outline" size={22} color={palette.primary} />
                  </View>
                  <Text style={[styles.dropzoneTitle, { color: palette.text }]}>
                    Choose a file from device
                  </Text>
                  <Text style={[styles.dropzoneSubtitle, { color: palette.textMuted }]}>
                    Up to {MAX_UPLOAD_SIZE_LABEL} per file
                  </Text>
                </Pressable>
              )}
            </View>

            {uploading && uploadStage ? <InlineBanner tone="info" message={uploadStage} /> : null}

            <PrimaryButton
              label={uploading ? uploadStage ?? 'Uploading...' : 'Publish Study Material'}
              icon="cloud-upload-outline"
              onPress={handleUploadSubmit}
              loading={uploading}
            />
          </View>
        ) : (
          <View style={styles.listGap}>
            <View style={styles.manageTopBar}>
              <Text style={[styles.manageCountText, { color: palette.textSecondary }]}>
                {isAdmin ? 'Showing all uploaded materials' : 'Materials uploaded by you'}
              </Text>
              <Pressable
                onPress={() => loadMyUploads(true)}
                disabled={loadingUploads || refreshingUploads}
                style={[
                  styles.refreshBtn,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <Ionicons name="refresh-outline" size={16} color={palette.text} />
                <Text style={[styles.refreshBtnText, { color: palette.text }]}>Refresh</Text>
              </Pressable>
            </View>

            {uploadsError ? <InlineBanner tone="error" message={uploadsError} /> : null}
            {manageBanner ? (
              <InlineBanner tone={manageBanner.tone} message={manageBanner.message} />
            ) : null}

            {loadingUploads ? (
              <View
                style={[
                  styles.stateBox,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <ActivityIndicator size="small" color={palette.primary} />
                <Text style={[styles.stateText, { color: palette.textMuted }]}>
                  Loading uploads...
                </Text>
              </View>
            ) : myUploads.length === 0 ? (
              <View
                style={[
                  styles.stateBox,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <Ionicons name="cloud-upload-outline" size={28} color={palette.textMuted} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>No uploads yet</Text>
                <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                  Switch to Upload Material to share notes, lab manuals, or question papers.
                </Text>
                <View style={styles.emptyAction}>
                  <PrimaryButton
                    label="Upload Material"
                    icon="add-circle-outline"
                    variant="secondary"
                    onPress={() => setActiveTab('upload')}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.listGap}>
                {myUploads.map((item) => (
                  <MaterialCard
                    key={item.id}
                    material={item}
                    subjectLabel={
                      item.subjects ? `${item.subjects.code} · ${item.subjects.name}` : null
                    }
                    onPressSubject={() =>
                      router.push({
                        pathname: '/subject/[id]',
                        params: { id: item.subject_id },
                      } as unknown as Href)
                    }
                    bookmarked={isBookmarked(item.id)}
                    bookmarkBusy={togglingIds.has(item.id)}
                    onToggleBookmark={() => handleToggleBookmark(item.id)}
                    cached={cachedIds.has(item.id)}
                    opening={openingId === item.id}
                    onOpen={() => handleOpenMaterial(item)}
                    canPin
                    pinning={pinningId === item.id}
                    onTogglePin={() => handleTogglePin(item)}
                    canEdit
                    onEdit={() => openEditModal(item)}
                    canDelete
                    deleting={deletingId === item.id}
                    onDelete={() => handleDelete(item)}
                  />
                ))}
              </View>
            )}
          </View>
        )}
      </View>

      {/* Edit Material Modal */}
      <Modal
        visible={Boolean(editingMaterial)}
        transparent
        animationType="fade"
        onRequestClose={closeEditModal}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}>
          <Pressable style={styles.modalDismissArea} onPress={closeEditModal} />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={styles.headerText}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>Edit Material</Text>
                <Text style={[styles.modalSubtitle, { color: palette.textMuted }]} numberOfLines={1}>
                  {editingMaterial?.file_name}
                </Text>
              </View>
              <Pressable onPress={closeEditModal} disabled={savingEdit} hitSlop={8}>
                <Ionicons name="close" size={22} color={palette.textMuted} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {editError ? <InlineBanner tone="error" message={editError} /> : null}

              <FormInput
                label="Title *"
                value={editTitle}
                onChangeText={setEditTitle}
                editable={!savingEdit}
              />

              <FormInput
                label="Description (optional)"
                value={editDescription}
                onChangeText={setEditDescription}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={styles.multilineInput}
                editable={!savingEdit}
              />

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Category</Text>
                <View style={styles.categoryGrid}>
                  {MATERIAL_CATEGORIES.map((cat) => {
                    const meta = getCategoryMeta(cat.value, palette);
                    const selected = editCategory === cat.value;
                    return (
                      <Pressable
                        key={cat.value}
                        disabled={savingEdit}
                        onPress={() => setEditCategory(cat.value)}
                        style={[
                          styles.categoryChip,
                          {
                            backgroundColor: selected ? meta.bg : palette.background,
                            borderColor: selected ? meta.color : palette.border,
                          },
                        ]}>
                        <Ionicons
                          name={meta.icon}
                          size={14}
                          color={selected ? meta.color : palette.textMuted}
                        />
                        <Text
                          style={[
                            styles.categoryChipText,
                            { color: selected ? meta.color : palette.textSecondary },
                          ]}>
                          {cat.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <FormInput
                label="Unit number (optional)"
                placeholder="e.g., 1, 2, 3..."
                value={editUnitText}
                onChangeText={(val) => setEditUnitText(val.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={2}
                editable={!savingEdit}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <View style={styles.flex}>
                <PrimaryButton
                  label="Cancel"
                  variant="secondary"
                  onPress={closeEditModal}
                  disabled={savingEdit}
                />
              </View>
              <View style={styles.flex}>
                <PrimaryButton
                  label="Save Changes"
                  icon="save-outline"
                  onPress={handleSaveEdit}
                  loading={savingEdit}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Quick "+ New Subject" Modal */}
      <Modal
        visible={showNewSubjectModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!creatingSubject) {
            setShowNewSubjectModal(false);
          }
        }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}>
          <Pressable
            style={styles.modalDismissArea}
            onPress={() => {
              if (!creatingSubject) {
                setShowNewSubjectModal(false);
              }
            }}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={styles.headerText}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>New Subject</Text>
                <Text style={[styles.modalSubtitle, { color: palette.textMuted }]}>
                  Create a subject inside one of your course groups
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  if (!creatingSubject) {
                    setShowNewSubjectModal(false);
                  }
                }}
                hitSlop={8}>
                <Ionicons name="close" size={22} color={palette.textMuted} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {subjModalError ? <InlineBanner tone="error" message={subjModalError} /> : null}

              <AcademicPicker
                label="Course group *"
                options={manageableCourses.map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` }))}
                selectedId={subjModalCourseId}
                onSelect={setSubjModalCourseId}
                emptyText="Join a course group in Profile first."
                disabled={creatingSubject}
              />

              <AcademicPicker
                label="Academic year *"
                options={years.map((y) => ({ id: y.id, label: y.name }))}
                selectedId={subjModalYearId}
                onSelect={(id) => {
                  setSubjModalYearId(id);
                  setSubjModalBatchId(null);
                }}
                emptyText="No academic years configured."
                disabled={creatingSubject}
              />

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Target batch
                </Text>
                <View style={styles.categoryGrid}>
                  <Pressable
                    onPress={() => setSubjModalBatchId(null)}
                    style={[
                      styles.categoryChip,
                      {
                        backgroundColor:
                          subjModalBatchId === null ? palette.primarySoft : palette.background,
                        borderColor:
                          subjModalBatchId === null ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.categoryChipText,
                        {
                          color:
                            subjModalBatchId === null ? palette.primary : palette.textSecondary,
                        },
                      ]}>
                      All Batches
                    </Text>
                  </Pressable>
                  {modalBatches.map((b) => {
                    const selected = subjModalBatchId === b.id;
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => setSubjModalBatchId(b.id)}
                        style={[
                          styles.categoryChip,
                          {
                            backgroundColor: selected ? palette.primarySoft : palette.background,
                            borderColor: selected ? palette.primary : palette.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.categoryChipText,
                            { color: selected ? palette.primary : palette.textSecondary },
                          ]}>
                          {b.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <FormInput
                label="Subject code *"
                placeholder="e.g., BCA302"
                value={subjModalCode}
                onChangeText={setSubjModalCode}
                autoCapitalize="characters"
                editable={!creatingSubject}
              />

              <FormInput
                label="Subject name *"
                placeholder="e.g., Operating Systems"
                value={subjModalName}
                onChangeText={setSubjModalName}
                editable={!creatingSubject}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <View style={styles.flex}>
                <PrimaryButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setShowNewSubjectModal(false)}
                  disabled={creatingSubject}
                />
              </View>
              <View style={styles.flex}>
                <PrimaryButton
                  label="Create Subject"
                  icon="add-circle-outline"
                  onPress={handleCreateSubject}
                  loading={creatingSubject}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fullWidth: { width: '100%' },
  scrollContent: { padding: 16, paddingBottom: 32 },
  container: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    gap: 16,
  },
  restrictedScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  restrictedCard: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 20,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 12,
  },
  restrictedIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restrictedTitle: { fontSize: 20, fontWeight: '700' },
  restrictedDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1, gap: 3 },
  pageTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  pageSubtitle: { fontSize: 13, lineHeight: 19 },
  segmentedControl: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  segmentText: { fontSize: 13, fontWeight: '700' },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Platform.OS === 'web' ? 24 : 18,
    gap: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  noticeWrap: { gap: 10 },
  successBlock: { gap: 10 },
  successActions: { flexDirection: 'row', gap: 10 },
  fieldGroup: { gap: 7 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: { fontSize: 13, fontWeight: '600' },
  inlineLink: { fontSize: 12, fontWeight: '700' },
  newSubjectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  newSubjectBtnText: { fontSize: 12, fontWeight: '700' },
  fileHint: { fontSize: 12, marginTop: -3 },
  multilineInput: { minHeight: 80, paddingTop: 10 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  categoryChipText: { fontSize: 13, fontWeight: '600' },
  pickerDropzone: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  dropzoneIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  dropzoneTitle: { fontSize: 15, fontWeight: '700' },
  dropzoneSubtitle: { fontSize: 12 },
  pickedFileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  pickedTypeBadge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 },
  pickedTypeText: { fontSize: 11, fontWeight: '800' },
  pickedInfo: { flex: 1, gap: 2 },
  pickedName: { fontSize: 14, fontWeight: '600' },
  pickedSize: { fontSize: 12 },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  smallBtnText: { fontSize: 12, fontWeight: '700' },
  manageTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 2,
  },
  manageCountText: { fontSize: 13, fontWeight: '600' },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  refreshBtnText: { fontSize: 12, fontWeight: '700' },
  listGap: { gap: 12 },
  stateBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stateText: { fontSize: 13, fontWeight: '500' },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 340,
  },
  emptyAction: { width: '100%', maxWidth: 220, marginTop: 6 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 16, 32, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalDismissArea: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  modalCard: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '88%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 14,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 28,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalSubtitle: { fontSize: 12, marginTop: 1 },
  modalBody: { gap: 14, paddingBottom: 6 },
  modalFooter: { flexDirection: 'row', gap: 10, paddingTop: 4 },
});
