import os from "os";
import fs from "fs";
import type { Firestore as AdminFirestore } from "firebase-admin/firestore";
import { doc, getDoc } from "firebase/firestore";
import { extractErrorCode, logFirestoreFailure, logStructured } from "./logger";

export type HealthStatus = "operational" | "degraded" | "unavailable";

export interface FirestoreHealthCheckResult {
  status: HealthStatus;
  latencyMs: number | null;
  checkedAt: string;
  cached: boolean;
  source: "admin_sdk" | "client_sdk" | "none";
  errorCode?: string;
}

export interface BackupStatusResult {
  lastBackupAt: string | null;
  backupType: string | null;
  status: string | null;
  source: "firestore_metadata" | "unavailable";
  note: string;
}

export interface CloudMonitoringMetrics {
  enabled: boolean;
  available: boolean;
  instanceCount: number | null;
  containerCpuUtilizationPct: number | null;
  containerMemoryUtilizationPct: number | null;
  requestCountPerSec: number | null;
  note?: string;
}

const HEALTH_CACHE_TTL_MS = 45_000;
const BACKUP_CACHE_TTL_MS = 5 * 60_000;
const CLOUD_MONITORING_CACHE_TTL_MS = 60_000;

let cachedHealth: { result: FirestoreHealthCheckResult; expiresAt: number } | null = null;
let cachedBackup: { result: BackupStatusResult; expiresAt: number } | null = null;
let cachedCloudMonitoring: { result: CloudMonitoringMetrics; expiresAt: number } | null = null;

export function resetHealthMonitoringCaches(): void {
  cachedHealth = null;
  cachedBackup = null;
  cachedCloudMonitoring = null;
}

/**
 * Performs a real, lightweight single-document Firestore read (ping) with short
 * caching so dashboard polling never burns Firestore read quota.
 */
export async function checkFirestoreHealth(params: {
  adminDb: AdminFirestore | null;
  clientDb: any | null;
  forceRefresh?: boolean;
}): Promise<FirestoreHealthCheckResult> {
  const now = Date.now();
  if (!params.forceRefresh && cachedHealth && now < cachedHealth.expiresAt) {
    return { ...cachedHealth.result, cached: true };
  }

  const started = now;
  const checkedAt = new Date(now).toISOString();

  if (params.adminDb) {
    try {
      await params.adminDb.collection("test").doc("connection").get();
      const latencyMs = Math.max(1, Date.now() - started);
      const result: FirestoreHealthCheckResult = {
        status: latencyMs > 2500 ? "degraded" : "operational",
        latencyMs,
        checkedAt,
        cached: false,
        source: "admin_sdk",
      };
      cachedHealth = { result, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
      return result;
    } catch (err) {
      logFirestoreFailure("health_ping", "test/connection", err);
      const errorCode = extractErrorCode(err);
      // Try client SDK fallback only if Admin lacks IAM permissions
      if (!params.clientDb) {
        const result: FirestoreHealthCheckResult = {
          status: "unavailable",
          latencyMs: Math.max(1, Date.now() - started),
          checkedAt,
          cached: false,
          source: "admin_sdk",
          errorCode,
        };
        cachedHealth = { result, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
        return result;
      }
    }
  }

  if (params.clientDb) {
    try {
      const clientStarted = Date.now();
      await getDoc(doc(params.clientDb, "test", "connection"));
      const latencyMs = Math.max(1, Date.now() - clientStarted);
      const result: FirestoreHealthCheckResult = {
        status: latencyMs > 2500 ? "degraded" : "operational",
        latencyMs,
        checkedAt,
        cached: false,
        source: "client_sdk",
      };
      cachedHealth = { result, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
      return result;
    } catch (err) {
      logFirestoreFailure("health_ping_client", "test/connection", err);
      const result: FirestoreHealthCheckResult = {
        status: "unavailable",
        latencyMs: Math.max(1, Date.now() - started),
        checkedAt,
        cached: false,
        source: "client_sdk",
        errorCode: extractErrorCode(err),
      };
      cachedHealth = { result, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
      return result;
    }
  }

  const result: FirestoreHealthCheckResult = {
    status: "unavailable",
    latencyMs: null,
    checkedAt,
    cached: false,
    source: "none",
    errorCode: "FIRESTORE_NOT_INITIALIZED",
  };
  cachedHealth = { result, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
  return result;
}

/**
 * Reads ONLY real recorded backup metadata from Firestore (system_backups/latest).
 * Never fabricates a scheduled/virtual backup timestamp like 04:00 AM.
 */
export async function getRealBackupStatus(params: {
  adminDb: AdminFirestore | null;
  forceRefresh?: boolean;
}): Promise<BackupStatusResult> {
  const now = Date.now();
  if (!params.forceRefresh && cachedBackup && now < cachedBackup.expiresAt) {
    return cachedBackup.result;
  }

  if (!params.adminDb) {
    const unavailable: BackupStatusResult = {
      lastBackupAt: null,
      backupType: null,
      status: null,
      source: "unavailable",
      note: "غير متاح (Firebase Admin غير مهيأ لقراءة سجل النسخ الاحتياطي)",
    };
    cachedBackup = { result: unavailable, expiresAt: now + BACKUP_CACHE_TTL_MS };
    return unavailable;
  }

  try {
    const snap = await params.adminDb.collection("system_backups").doc("latest").get();
    if (!snap.exists) {
      const result: BackupStatusResult = {
        lastBackupAt: null,
        backupType: null,
        status: null,
        source: "unavailable",
        note: "لم تُسجَّل نسخة احتياطية حقيقية بعد",
      };
      cachedBackup = { result, expiresAt: now + BACKUP_CACHE_TTL_MS };
      return result;
    }
    const data = snap.data() || {};
    const rawTime = typeof data.completedAt === "string"
      ? data.completedAt
      : typeof data.timestamp === "string"
        ? data.timestamp
        : null;
    const parsedTime = rawTime && !Number.isNaN(new Date(rawTime).getTime()) ? rawTime : null;

    const result: BackupStatusResult = {
      lastBackupAt: parsedTime,
      backupType: typeof data.type === "string" ? data.type : null,
      status: typeof data.status === "string" ? data.status : null,
      source: parsedTime ? "firestore_metadata" : "unavailable",
      note: parsedTime ? "مقروء من سجل النسخ الاحتياطي الفعلي في Firestore" : "لا يوجد طابع زمني صالح في سجل النسخ",
    };
    cachedBackup = { result, expiresAt: now + BACKUP_CACHE_TTL_MS };
    return result;
  } catch (err) {
    logFirestoreFailure("backup_status_read", "system_backups/latest", err);
    const result: BackupStatusResult = {
      lastBackupAt: null,
      backupType: null,
      status: null,
      source: "unavailable",
      note: "تعذر قراءة سجل النسخ الاحتياطي الفعلي",
    };
    cachedBackup = { result, expiresAt: now + BACKUP_CACHE_TTL_MS };
    return result;
  }
}

/**
 * Optional, read-only Google Cloud Monitoring API hook.
 * Disabled by default unless GOOGLE_CLOUD_MONITORING_ENABLED="true".
 * Requires least-privilege IAM role `roles/monitoring.viewer` on the service account.
 * Never activates paid services or throws unhandled errors.
 */
export async function fetchOptionalCloudMonitoringMetrics(params: {
  projectId: string;
  forceRefresh?: boolean;
}): Promise<CloudMonitoringMetrics> {
  const enabled = String(process.env.GOOGLE_CLOUD_MONITORING_ENABLED || "").toLowerCase() === "true";
  if (!enabled) {
    return {
      enabled: false,
      available: false,
      instanceCount: null,
      containerCpuUtilizationPct: null,
      containerMemoryUtilizationPct: null,
      requestCountPerSec: null,
      note: "غير مفعّل (اضبط GOOGLE_CLOUD_MONITORING_ENABLED=true مع صلاحية roles/monitoring.viewer)",
    };
  }

  const now = Date.now();
  if (!params.forceRefresh && cachedCloudMonitoring && now < cachedCloudMonitoring.expiresAt) {
    return cachedCloudMonitoring.result;
  }

  const serviceName = String(process.env.K_SERVICE || process.env.CLOUD_RUN_SERVICE_NAME || "").trim();
  const projectId = String(process.env.GOOGLE_CLOUD_PROJECT || params.projectId || "").trim();
  if (!serviceName || !projectId) {
    const result: CloudMonitoringMetrics = {
      enabled: true,
      available: false,
      instanceCount: null,
      containerCpuUtilizationPct: null,
      containerMemoryUtilizationPct: null,
      requestCountPerSec: null,
      note: "متغير K_SERVICE أو projectId غير متاح في هذه البيئة",
    };
    cachedCloudMonitoring = { result, expiresAt: now + CLOUD_MONITORING_CACHE_TTL_MS };
    return result;
  }

  try {
    // Obtain access token from Cloud Run metadata server (zero hardcoded keys)
    const tokenRes = await fetch(
      "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
      {
        headers: { "Metadata-Flavor": "Google" },
        signal: AbortSignal.timeout(2500),
      }
    );
    if (!tokenRes.ok) {
      throw new Error(`Metadata token HTTP ${tokenRes.status}`);
    }
    const tokenJson: any = await tokenRes.json();
    const accessToken = String(tokenJson?.access_token || "").trim();
    if (!accessToken) {
      throw new Error("Missing metadata access token");
    }

    const endTime = new Date(now).toISOString();
    const startTime = new Date(now - 5 * 60_000).toISOString();

    const queryMetric = async (metricType: string): Promise<number | null> => {
      const filter = encodeURIComponent(
        `metric.type="${metricType}" AND resource.type="cloud_run_revision" AND resource.labels.service_name="${serviceName}"`
      );
      const url = `https://monitoring.googleapis.com/v3/projects/${encodeURIComponent(
        projectId
      )}/timeSeries?filter=${filter}&interval.startTime=${encodeURIComponent(
        startTime
      )}&interval.endTime=${encodeURIComponent(endTime)}&view=FULL&pageSize=10`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(3500),
      });
      if (!res.ok) return null;
      const body: any = await res.json();
      const series = Array.isArray(body?.timeSeries) ? body.timeSeries : [];
      if (series.length === 0) return null;
      const firstPoint = series[0]?.points?.[0]?.value;
      if (!firstPoint) return null;
      const val = firstPoint.doubleValue ?? firstPoint.int64Value ?? firstPoint.distributionValue?.mean;
      const num = Number(val);
      return Number.isFinite(num) ? num : null;
    };

    const [cpuUtil, memUtil, instanceCount] = await Promise.all([
      queryMetric("run.googleapis.com/container/cpu/utilizations"),
      queryMetric("run.googleapis.com/container/memory/utilizations"),
      queryMetric("run.googleapis.com/container/instance_count"),
    ]);

    const result: CloudMonitoringMetrics = {
      enabled: true,
      available: cpuUtil !== null || memUtil !== null || instanceCount !== null,
      instanceCount: instanceCount !== null ? Math.round(instanceCount) : null,
      containerCpuUtilizationPct: cpuUtil !== null ? Math.round(cpuUtil * 1000) / 10 : null,
      containerMemoryUtilizationPct: memUtil !== null ? Math.round(memUtil * 1000) / 10 : null,
      requestCountPerSec: null,
    };
    cachedCloudMonitoring = { result, expiresAt: now + CLOUD_MONITORING_CACHE_TTL_MS };
    return result;
  } catch (err) {
    logStructured("WARNING", "cloud_monitoring_unavailable", "Optional Cloud Monitoring API query skipped/unavailable", {
      error: err,
    });
    const result: CloudMonitoringMetrics = {
      enabled: true,
      available: false,
      instanceCount: null,
      containerCpuUtilizationPct: null,
      containerMemoryUtilizationPct: null,
      requestCountPerSec: null,
      note: "تعذر الاتصال بـ Cloud Monitoring API (تحقق من IAM: roles/monitoring.viewer)",
    };
    cachedCloudMonitoring = { result, expiresAt: now + CLOUD_MONITORING_CACHE_TTL_MS };
    return result;
  }
}

export function collectRuntimeMetrics() {
  const cpus = os.cpus() || [];
  const cpuCores = cpus.length > 0 ? cpus.length : null;
  const loadAvg = os.loadavg ? os.loadavg() : [];
  const load1m = Number.isFinite(loadAvg[0]) ? loadAvg[0] : null;
  const hostCpuLoadPct =
    cpuCores && load1m !== null && load1m >= 0
      ? Math.round(Math.min(100, Math.max(0, (load1m / cpuCores) * 100)) * 10) / 10
      : null;

  const totalMemBytes = os.totalmem();
  const freeMemBytes = os.freemem();
  const hostMemValid = Number.isFinite(totalMemBytes) && totalMemBytes > 0 && Number.isFinite(freeMemBytes);
  const usedMemBytes = hostMemValid ? Math.max(0, totalMemBytes - freeMemBytes) : null;

  const procMem = process.memoryUsage();
  const processRssMb = Math.round((procMem.rss / (1024 ** 2)) * 10) / 10;
  const processHeapUsedMb = Math.round((procMem.heapUsed / (1024 ** 2)) * 10) / 10;
  const processHeapTotalMb = Math.round((procMem.heapTotal / (1024 ** 2)) * 10) / 10;

  let storageTotalGb: number | null = null;
  let storageUsedGb: number | null = null;
  let storageFreeGb: number | null = null;
  let storageUsagePct: number | null = null;

  try {
    if (typeof (fs as any).statfsSync === "function") {
      const stats = (fs as any).statfsSync("/");
      const bsize = Number(stats.bsize);
      const blocks = Number(stats.blocks);
      const bfree = Number(stats.bfree);
      const totalBytes = bsize * blocks;
      const freeBytes = bsize * bfree;
      if (Number.isFinite(totalBytes) && totalBytes > 0) {
        storageTotalGb = Math.round((totalBytes / (1024 ** 3)) * 10) / 10;
        storageFreeGb = Math.round((freeBytes / (1024 ** 3)) * 10) / 10;
        storageUsedGb = Math.round(((totalBytes - freeBytes) / (1024 ** 3)) * 10) / 10;
        storageUsagePct = Math.round(((totalBytes - freeBytes) / totalBytes) * 1000) / 10;
      }
    }
  } catch {
    // statfs not available
  }

  return {
    cpuCores,
    hostCpuLoadPct,
    load1m: load1m !== null ? Math.round(load1m * 100) / 100 : null,
    hostMemoryTotalGb: hostMemValid ? Math.round((totalMemBytes / (1024 ** 3)) * 10) / 10 : null,
    hostMemoryUsedGb: usedMemBytes !== null ? Math.round((usedMemBytes / (1024 ** 3)) * 10) / 10 : null,
    hostMemoryUsagePct:
      hostMemValid && usedMemBytes !== null
        ? Math.round(Math.min(100, Math.max(0, (usedMemBytes / totalMemBytes) * 100)) * 10) / 10
        : null,
    storageTotalGb,
    storageUsedGb,
    storageFreeGb,
    storageUsagePct,
    processRssMb,
    processHeapUsedMb,
    processHeapTotalMb,
    processUptimeSec: Math.floor(process.uptime()),
    isCloudRunEnv: Boolean(process.env.K_SERVICE || process.env.K_REVISION),
    cloudRunRevision: process.env.K_REVISION || null,
    cloudRunRegion: process.env.GOOGLE_CLOUD_REGION || null,
  };
}
