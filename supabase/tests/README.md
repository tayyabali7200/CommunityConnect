# Supabase SQL Test Scripts

Run these scripts in the **Supabase Dashboard → SQL Editor** against your project **after** pushing migrations (`npm.cmd run db:push -- --remote`).

Every `phase*_rls.sql` script is wrapped in `BEGIN ... ROLLBACK` so no test data persists. `phase10_audit.sql` is read-only and can be run at any time.

| Order | Script | Expected Final Message |
| --- | --- | --- |
| 1 | `phase2_rls.sql` | `NOTICE: ALL PHASE 2 TESTS PASSED` |
| 2 | `phase5_rls.sql` | `NOTICE: ALL PHASE 5 TESTS PASSED` |
| 3 | `phase6_rls.sql` | `NOTICE: ALL PHASE 6 TESTS PASSED` |
| 4 | `phase7_rls.sql` | `NOTICE: ALL PHASE 7 TESTS PASSED` |
| 5 | `phase8_rls.sql` | `NOTICE: ALL PHASE 8 TESTS PASSED` |
| 6 | `phase9_rls.sql` | `NOTICE: ALL PHASE 9 TESTS PASSED` |
| 7 | `phase10_audit.sql` | `NOTICE: AUDIT PASSED` |

> **Note:** Supabase Realtime WebSocket delivery (`phase9`) and mobile camera/QR/storage flows cannot be tested inside SQL and must be verified on device.
