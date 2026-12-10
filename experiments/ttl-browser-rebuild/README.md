# Independent TTL browser export experiment

This is a new implementation, with no imports from the existing login, export or database workers.

It starts a fresh standard Chromium session, opens the configured company login page, submits the normal UI login once, verifies the signed-in identity, and follows the report-menu links. It selects the signed-in employee, validates that the export link has the same employee and current year, downloads the workbook and validates store/month columns.

It does not write schedules or connect to a database. It does not copy browser cookies, override browser fingerprints, bypass challenges, save passwords, publish screenshots, upload reports, or log business rows. Interactive verification is reported as a separate failure and is not solved automatically.

If standard headless Chromium receives HTTP 403 on the initial login-page read, it compares standard headed Chromium on the same runner before any credential has been submitted. Dependencies are pinned after a verified GitHub installation. Linux and Windows test runs are recorded separately; success in one environment does not imply success in another.

## Inputs

Existing GitHub Actions secrets `TTL_ACCOUNT` and `TTL_PASSWORD` supply a single test account. An optional secret `TTL_REBUILD_TEST_ACCOUNTS` supplies a JSON array of account/password objects for sequential independent sessions. Credentials must never be committed or provided as workflow-dispatch text inputs.

## Test scope

Only the experiment branch push or a manual workflow run starts this test. There is no scheduled run and no connection to the planner UI. Only sanitized stage/status diagnostics are retained for three days; downloaded workbook files are temporary and are not uploaded as artifacts.

Run locally without contacting the company: `python -m unittest discover -s . -p 'test_*.py'`.

Live success requires completed GitHub-hosted login, correct employee/year export and validated Excel parsing. Local UI success or unit-test success is insufficient evidence of GitHub connectivity.
