# ClassDeck

ClassDeck is a universal study material distribution app built for **Android, iOS, and Web** with **Expo SDK 58** and **React Native Web**. It organizes notes, lab manuals, question papers, syllabi, and slide decks by **course group (BCA, BBA, BCom, etc.), academic year, batch, and subject**, with role-based access for **Students**, **Faculty**, and **Admins**.

## Key Features

- **Course Groups & Academic Hierarchy**: Students belong to a specific `Course → Academic Year → Batch`. Subjects and notifications filter strictly by `course_id`, `year_id`, and `batch_id` (plus year-wide subjects and global notifications where IDs are `null`).
- **Faculty Course Groups**: Faculty can join/leave existing Course Groups, create new Course Groups (auto-joining on creation), filter Dashboard/Upload by their joined departments, and create new Subjects inside joined courses directly from the Upload tab (`+ New Subject`).
- **Authentication & Invite Guard**: Supports Email/Password sign-in, password reset, **direct Google Sign-In on Web** (`GoogleAuthProvider` + `signInWithPopup`), and a configurable **Faculty Access Code** (`app_settings.faculty_invite_code`, demo default `FACULTY2026`) verified during onboarding.
- **Pinned / Exam-Important Materials**: Faculty (upload owners) and admins can pin/unpin critical notes and question papers. Pinned items always sort first (`is_pinned DESC, created_at DESC`) with an amber badge and border accent.
- **Upload Guardrail (20 MB)**: Files larger than **20 MB** are blocked before upload with a clear error message showing the selected file's size.
- **Offline Cache & Storage Manager**: Native (Android/iOS) downloads and caches files locally via `expo-file-system` (`File`, `Directory`, `Paths`), opens/shares via `expo-sharing`, displays an **Offline Ready** badge, and includes an **Offline Storage** card in Profile showing cached file count, MB used, and a **Clear Offline Cache** button.
- **Faculty Content Studio & Admin Console**: Upload PDF/PPTX/DOCX/PNG/JPG, edit metadata (`title`, `description`, `category`, `unit_number`) without re-uploading, manage Course Groups, Subjects, Years & Batches, User Roles, student year promotions, and the `faculty_invite_code`.
- **Synced Bookmarks & Notifications**: Instant bookmark toggles synced across all views, plus a bell icon with unread counter and a course/year/batch-targeted notification feed with custom announcements.

## Tech Stack

| Layer | Technology |
| --- | --- |
| App & Navigation | Expo SDK 58 (`~58.1.5`), React Native `0.88.2`, React `19.3.0`, Expo Router (`web.output: "single"` SPA mode) |
| Web Support | React Native Web (`~0.21.4`) with responsive desktop card layouts and dynamic light/dark autofill styling |
| Icons & Styling | `@expo/vector-icons` (`Ionicons`) + React Native `StyleSheet` (no extra UI libraries) |
| Authentication | Firebase JS SDK v13 (`firebase/auth` — `browserLocalPersistence` + Google Popup on Web; `AsyncStorage` persistence on Native) |
| Database & Storage | Supabase PostgreSQL & Storage (`@supabase/supabase-js` v2, `react-native-url-polyfill`, `expo-sqlite/localStorage/install` on native) |
| File Handling | `expo-document-picker`, `expo-file-system` (SDK 58 `File`/`Directory`/`Paths`), `expo-sharing` |
| Type Safety | TypeScript `~6.0.3` (`strict: true`) |

## Database Schema Summary

Supabase PostgreSQL tables (`public` schema):

| Table | Key Columns |
| --- | --- |
| `courses` | `id`, `code` (unique, e.g. `BCA`, `BBA`, `BCom`), `name`, `description`, `created_by`, `created_at` |
| `faculty_courses` | `id`, `faculty_uid`, `course_id`, `created_at` |
| `app_settings` | `key` (PK, e.g. `faculty_invite_code`), `value`, `updated_at` |
| `academic_years` | `id`, `name`, `sort_order` |
| `batches` | `id`, `year_id`, `name` |
| `profiles` | `firebase_uid`, `email`, `full_name`, `role` (`student` \| `faculty` \| `admin`), `course_id`, `year_id`, `batch_id`, `created_at` |
| `subjects` | `id`, `course_id`, `year_id`, `batch_id` (nullable = all batches), `code`, `name`, `faculty_uid`, `created_at` |
| `materials` | `id`, `subject_id`, `uploaded_by`, `title`, `description`, `category` (`notes` \| `lab_manual` \| `question_paper` \| `syllabus` \| `slides`), `unit_number`, `file_url`, `file_path`, `file_name`, `file_type`, `file_size_bytes`, `download_count`, `is_pinned`, `created_at` |
| `bookmarks` | `id`, `user_uid`, `material_id`, `created_at` |
| `notifications` | `id`, `title`, `body`, `course_id`, `year_id`, `batch_id`, `subject_id`, `material_id`, `created_by`, `created_at` |

**Supabase Storage Bucket**: `study-materials` (public bucket; files stored at `<subject_id>/<timestamp>_<sanitized_file_name>`, capped at 20 MB in the app).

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
   npx expo start          # Interactive menu / Expo Go
   npx expo start --web    # Web SPA (output: "single")
   npx expo start --android
   npx expo start --ios
   ```

## Demo Roles & Faculty Access Code

- **Student**: Picks Course (`BCA`, `BBA`, `BCom`, …) → Academic Year → Batch during onboarding. Sees only matching subjects, materials, and notifications (plus global alerts). Can bookmark, search, cache offline (native), and switch placement in Profile.
- **Faculty**: Requires the **Faculty Access Code** during onboarding (seeded demo default: **`FACULTY2026`**, editable by admins in `Admin → Courses & Code`). Can join/leave/create Course Groups, add Subjects inside joined courses, upload files (up to 20 MB, auto-notifying the target course/year/batch), pin/edit/delete own uploads, and post announcements.
- **Admin**: Full access across all courses, subjects, years, batches, materials, user role assignments, student year promotions, announcements, and the active `faculty_invite_code`.

> **Google Sign-In note**: Direct `signInWithPopup` Google Sign-In works immediately on **Web** once the domain is added under *Firebase Console → Authentication → Settings → Authorized domains*. On Expo Go mobile, use Email & Password (native Google OAuth requires SHA-1 fingerprints and a standalone/dev build).

## Deployment

### Web — Firebase Hosting

1. Export the static SPA bundle (`web.output: "single"` outputs `dist/`):

   ```bash
   npx expo export --platform web
   ```

2. Install/login to Firebase CLI and initialize Hosting (first time only):

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase init hosting
   ```

   - Public directory: `dist`
   - Configure as a single-page app (rewrite all URLs to `/index.html`): **Yes**
   - Overwrite `dist/index.html`: **No**

3. Deploy:

   ```bash
   firebase deploy --only hosting
   ```

4. Add your deployed `*.web.app` / `*.firebaseapp.com` domain to **Firebase Authentication → Authorized domains** so Web Google Sign-In works in production.

### Android APK — EAS Build

`app.json` is pre-configured with `name: "ClassDeck"`, `android.package: "com.classdeck.app"`, and `ios.bundleIdentifier: "com.classdeck.app"`.

1. Log in and configure EAS (first time only):

   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest build:configure
   ```

2. Add an APK `preview` profile in `eas.json` (if not already generated):

   ```json
   {
     "build": {
       "preview": {
         "android": {
           "buildType": "apk"
         }
       },
       "production": {}
     }
   }
   ```

3. Build the installable Android APK in the cloud:

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

   Remember to also configure your `EXPO_PUBLIC_*` environment variables in EAS (`eas env:create` or the Expo dashboard) so the cloud build includes your Firebase and Supabase keys.
