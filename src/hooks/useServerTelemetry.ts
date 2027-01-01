import { useState, useEffect, useCallback } from 'react';
import { SaaSServerMetrics } from '../types';
import { authorizedFetch } from '../lib/firebase';

export const EMPTY_SERVER_METRICS: SaaSServerMetrics = {
  uptimePercentage: null,
  processUptimeSec: null,
  cpuLoad: null,
  cpuSource: 'unavailable',
  memoryUsage: null,
  memoryUsedGb: null,
  memoryTotalGb: null,
  processRssMb: null,
  processHeapUsedMb: null,
  processHeapTotalMb: null,
  activeConnections: null,
  apiLatencyMs: null,
  databaseStatus: 'unavailable',
  databaseLatencyMs: null,
  lastBackup: null,
  backupStatusNote: null,
  backupSource: 'unavailable',
  activeRequestsPerSec: null,
  cpuCores: null,
  source: 'unavailable',
};

interface UseServerTelemetryOptions {
  initialMetrics?: SaaSServerMetrics;
  initialRefreshInterval?: number;
  enabled?: boolean;
}

export function useServerTelemetry({
  initialMetrics,
  initialRefreshInterval = 15,
  enabled = true,
}: UseServerTelemetryOptions = {}) {
  const [liveMetrics, setLiveMetrics] = useState<SaaSServerMetrics>(() => ({
    ...EMPTY_SERVER_METRICS,
    ...(initialMetrics?.source === 'live' ? initialMetrics : {}),
  }));
  const [telemetryError, setTelemetryError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState<number>(initialRefreshInterval);

  const fetchServerTelemetry = useCallback(async (forceRefresh = false) => {
    try {
      const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const url = forceRefresh
        ? '/api/v1/saas/server-metrics?refresh=1'
        : '/api/v1/saas/server-metrics';
      const res = await authorizedFetch(url, { method: 'GET' });
      const elapsed = Math.max(
        1,
        Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started)
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.success && data?.metrics) {
          const m = data.metrics as SaaSServerMetrics;
          setLiveMetrics({
            ...EMPTY_SERVER_METRICS,
            ...m,
            apiLatencyMs: m.apiLatencyMs ?? elapsed,
            source: 'live',
          });
          setTelemetryError(null);
          return;
        }
      }
      setTelemetryError(`تعذر جلب المؤشرات الحية (HTTP ${res.status})`);
    } catch {
      setTelemetryError('تعذر الاتصال بنقطة قراءة مؤشرات الخادم.');
    }
    setLiveMetrics((prev) => ({
      ...EMPTY_SERVER_METRICS,
      databaseStatus: 'unavailable',
      source: 'unavailable',
      updatedAt: prev.updatedAt,
    }));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void fetchServerTelemetry(false);
    if (refreshInterval <= 0) return;
    const timer = window.setInterval(() => {
      void fetchServerTelemetry(false);
    }, refreshInterval * 1000);
    return () => window.clearInterval(timer);
  }, [enabled, fetchServerTelemetry, refreshInterval]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    void fetchServerTelemetry(true).finally(() => {
      setTimeout(() => setIsRefreshing(false), 300);
    });
  }, [fetchServerTelemetry]);

  return {
    metrics: liveMetrics,
    telemetryError,
    isRefreshing,
    refreshInterval,
    setRefreshInterval,
    refresh: handleRefresh,
  };
}
