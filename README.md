# ClassDeck

ClassDeck is a universal study material distribution app built for **Android, iOS, and Web** with **Expo SDK 58** and **React Native Web**. It organizes notes, lab manuals, question papers, syllabi, and slide decks by **academic year, batch, and subject**, with role-based access for **Students**, **Faculty**, and **Admins**.

## Project Overview

- **Role-Aware Academic Distribution**: Students automatically see only subjects and materials mapped to their assigned `year_id` and `batch_id` (plus year-wide subjects where `batch_id` is `null`).
- **Cross-Platform Viewing & Offline Cache**: Web opens files in a new browser tab; Android and iOS download and cache files locally via `expo-file-system` (`File`, `Directory`, `Paths`) and open/share cached copies via `expo-sharing` without re-downloading.
- **Faculty Content Studio**: Faculty and admins upload PDF, PPTX, DOCX, PNG, and JPG files to Supabase Storage, edit material metadata (`title`, `description`, `category`, `unit_number`) without re-uploading, and delete materials from both Storage and PostgreSQL.
- **Synced Bookmarks**: Bookmark/unbookmark toggles sync instantaneously across Dashboard, Subject Detail, Upload Management, and Bookmarks.
- **Batch-Targeted Notifications**: Uploading a material automatically emits a notification targeted to the subject's year and batch. Faculty and admins can also post custom class announcements.
- **Admin Console**: Dedicated Admin tab to manage Subjects, Academic Years & Batches, and User Roles / student year promotions.

## Tech Stack

| Layer | Technology |
| --- | --- |
| App & Navigation | Expo SDK 58 (`~58.1.5`), React Native `0.88.2`, React `19.3.0`, Expo Router (`web.output: "single"` SPA mode) |
| Web Support | React Native Web (`~0.21.4`) with responsive desktop card layouts and dynamic light/dark autofill styling |
| Icons & Styling | `@expo/vector-icons` (`Ionicons`) + React Native `StyleSheet` (zero extra UI libraries) |
| Authentication | Firebase JS SDK v13 (`firebase/auth` with `browserLocalPersistence` on Web and `AsyncStorage` persistence on Native) |
| Database & Storage | Supabase PostgreSQL & Storage (`@supabase/supabase-js` v2, `react-native-url-polyfill`, `expo-sqlite/localStorage/install` on native) |
| File Handling | `expo-document-picker`, `expo-file-system` (SDK 58 `File`/`Directory`/`Paths`), `expo-sharing` |
| Type Safety | TypeScript `~6.0.3` (`strict: true`) |

## Database Schema Summary

Supabase PostgreSQL tables (`public` schema):

| Table | Key Columns |
| --- | --- |
| `academic_years` | `id`, `name`, `sort_order` |
| `batches` | `id`, `year_id`, `name` |
| `profiles` | `firebase_uid`, `email`, `full_name`, `role` (`student` \| `faculty` \| `admin`), `year_id`, `batch_id`, `created_at` |
| `subjects` | `id`, `year_id`, `batch_id` (nullable = all batches), `code`, `name`, `faculty_uid`, `created_at` |
| `materials` | `id`, `subject_id`, `uploaded_by`, `title`, `description`, `category` (`notes` \| `lab_manual` \| `question_paper` \| `syllabus` \| `slides`), `unit_number`, `file_url`, `file_path`, `file_name`, `file_type`, `file_size_bytes`, `download_count`, `created_at` |
| `bookmarks` | `id`, `user_uid`, `material_id`, `created_at` |
| `notifications` | `id`, `title`, `body`, `year_id` (nullable = global), `batch_id` (nullable = all batches), `subject_id`, `material_id`, `created_by`, `created_at` |

**Supabase Storage Bucket**: `study-materials` (public bucket; files stored at `<subject_id>/<timestamp>_<sanitized_file_name>`).

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Create `.env.local` in the project root**

   ```env
   EXPO_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id

   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
   ```

3. **Run typecheck**

   ```bash
   npx tsc --noEmit
   ```

4. **Start the app**

   ```bash
   npx expo start          # Expo Go / interactive menu
   npx expo start --web    # Web SPA (output: "single")
   npx expo start --android
   npx expo start --ios
   ```

## Demo Roles

Roles can be selected during onboarding for demo testing or updated anytime inside the **Admin** tab (`Users & Roles`).

| Role | Tabs Visible | Capabilities |
| --- | --- | --- |
| **Student** | Dashboard, Bookmarks, Profile | Browse subjects for assigned Year/Batch, search materials, download & cache offline (native), bookmark materials, receive batch-targeted notifications, switch Year/Batch in Profile. |
| **Faculty** | Dashboard, Bookmarks, Upload, Profile | All student viewing/bookmarking across every year, filter Dashboard by year, upload new materials (auto-notifies target batch), edit/delete own uploads, post custom class announcements. |
| **Admin** | Dashboard, Bookmarks, Upload, Admin, Profile | Full access to every feature: manage all materials across faculty, create/delete Subjects, add/delete Academic Years & Batches, change user roles, reassign or promote students to the next academic year, and post global or batch announcements. |

## Project Structure

```text
app/
  _layout.tsx              # Auth/profile route gate + global providers
  notifications.tsx        # Batch-targeted feed & announcement composer
  subject/[id].tsx         # Subject detail, category chips, search, cards
  (auth)/                  # Login, Register, Onboarding
  (tabs)/                  # Dashboard, Bookmarks, Upload, Admin, Profile
components/                # AcademicUI, AcademicPicker, MaterialCard, NotificationsBell
context/                   # AuthContext, BookmarksContext, NotificationsContext
lib/                       # firebase, supabase, materials, fileCache, notifications, format, profile
types/database.ts          # Typed Supabase schema interfaces
constants/Colors.ts        # Crisp light/dark academic palette
```
