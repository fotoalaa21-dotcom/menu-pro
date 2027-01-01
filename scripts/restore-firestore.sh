#!/usr/bin/env bash
# Menu Pro — Safe Firestore restore drill script (imports ONLY into a separate test database, NEVER overwrites production).
set -euo pipefail

# Default points to active project until optional migration to a dedicated 'menu-pro' project is completed.
PROJECT_ID="${FIREBASE_PROJECT_ID:-alaa-reklam}"
TARGET_TEST_DB="${RESTORE_TEST_DATABASE_ID:-}"
EXPORT_URI="${RESTORE_EXPORT_URI:-}"
PROD_DB="ai-studio-30776438-8471-42a7-9bad-50d61465027f"

if [[ -z "${TARGET_TEST_DB}" || -z "${EXPORT_URI}" ]]; then
  echo "ERROR: Set RESTORE_TEST_DATABASE_ID=<temp-db-id> and RESTORE_EXPORT_URI=gs://<bucket>/firestore-backups/<timestamp>" >&2
  exit 1
fi

if [[ "${TARGET_TEST_DB}" == "${PROD_DB}" || "${TARGET_TEST_DB}" == "(default)" ]]; then
  echo "ABORT: Refusing to import directly into production or default database." >&2
  exit 1
fi

echo "Importing '${EXPORT_URI}' into temporary verification database '${TARGET_TEST_DB}'..."
gcloud firestore import "${EXPORT_URI}" \
  --project="${PROJECT_ID}" \
  --database="${TARGET_TEST_DB}"

echo "Restore drill import submitted. Verify counts in tenants, orders, restaurants, merchant_configs, then delete '${TARGET_TEST_DB}'."
