# Android Deployment Guide (EAS Build)

Build an installable Android APK for testing with **EAS Build** (`eas.json` is preconfigured with `preview` APK and `production` app-bundle profiles).

## Security Note on Environment Variables

- `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are **embedded in the app bundle** and are not secrets (that is expected and safe for the anon key because Postgres RLS enforces access control).
- **Never** add `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ACCESS_TOKEN`, or `SUPABASE_DB_PASSWORD` to `eas.json` or EAS app environment variables.

## Exact Commands (PowerShell, from repo root)

1. **Log in to Expo / EAS:**
   ```powershell
   npx.cmd eas-cli login
   ```
2. **Initialize / link the EAS project (adds `extra.eas.projectId` to `app.json`):**
   ```powershell
   npx.cmd eas-cli init
   ```
3. **Set environment variables for the `preview` profile:**
   ```powershell
   npx.cmd eas-cli env:set --name EXPO_PUBLIC_SUPABASE_URL --value "<your-supabase-url>" --environment preview --visibility plaintext
   npx.cmd eas-cli env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<your-supabase-anon-key>" --environment preview --visibility plaintext
   ```
4. **Build the preview Android APK:**
   ```powershell
   npx.cmd eas-cli build --platform android --profile preview
   ```
   Wait for the cloud build to finish; EAS prints a download URL and QR code.
5. **Install on your Android phone:**
   - Open the download link (or scan the QR code) from EAS on your phone.
   - Download the `.apk`, allow "Install unknown apps" for your browser if prompted, and install **CommunityConnect** (`com.communityconnect.app`).

*(For Google Play release later, use `--profile production` to build an `.aab` app bundle.)*
