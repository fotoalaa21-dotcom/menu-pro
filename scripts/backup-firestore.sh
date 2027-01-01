#!/usr/bin/env bash
# Menu Pro — Manual/scheduled Firestore export script (NEVER runs automatically).
# Requires explicit operator confirmation & an existing private GCS bucket.
set -euo pipefail

# Default points to active project until optional migration to a dedicated 'menu-pro' project is completed.
PROJECT_ID="${FIREBASE_PROJECT_ID:-alaa-reklam}"
DATABASE_ID="${FIREBASE_DATABASE_ID:-ai-studio-30776438-8471-42a7-9bad-50d61465027f}"
BACKUP_BUCKET="${FIRESTORE_BACKUP_BUCKET:-}"

if [[ -z "${BACKUP_BUCKET}" ]]; then
  echo "ERROR: Set FIRESTORE_BACKUP_BUCKET=gs://<your-private-bucket> before running." >&2
  exit 1
fi

if [[ "${BACKUP_BUCKET}" != gs://* ]]; then
  echo "ERROR: FIRESTORE_BACKUP_BUCKET must start with gs://" >&2
  exit 1
fi

TIMESTAMP="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
EXPORT_URI="${BACKUP_BUCKET%/}/firestore-backups/${TIMESTAMP}"

echo "Exporting Firestore database '${DATABASE_ID}' in project '${PROJECT_ID}' to '${EXPORT_URI}'..."
gcloud firestore export "${EXPORT_URI}" \
  --project="${PROJECT_ID}" \
  --database="${DATABASE_ID}"

echo "Export command submitted successfully."
echo "After verifying completion in GCP Console, update Firestore doc 'system_backups/latest' via Admin SDK with:"
echo "  { completedAt: '$(date -u +%Y-%m-%dT%H:%M:%S.000Z)', type: 'manual_export', status: 'completed' }"
