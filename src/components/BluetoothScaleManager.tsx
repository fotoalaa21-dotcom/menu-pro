import React, { useState, useEffect, useCallback } from 'react';
import { Scale, Wifi, WifiOff, RefreshCw, Check, Lock, RotateCcw, AlertCircle, Zap } from 'lucide-react';
import { triggerHapticFeedback } from '../utils/haptic';
import { soundEngine } from '../lib/soundEffects';

export interface BluetoothScaleState {
  isConnected: boolean;
  isConnecting: boolean;
  deviceName: string | null;
  grossWeightKg: number;
  tareKg: number;
  netWeightKg: number;
  unit: 'kg' | 'g';
  isStable: boolean;
  error: string | null;
}

interface BluetoothScaleManagerProps {
  onWeightUpdate?: (netWeightKg: number, isStable: boolean) => void;
  onLockWeight?: (weightKg: number, weightGrams: number) => void;
  selectedItemName?: string;
  pricePerKg?: number;
  currency?: string;
  variant?: 'sidebar' | 'full' | 'compact';
}

export const BluetoothScaleManager: React.FC<BluetoothScaleManagerProps> = ({
  onWeightUpdate,
  onLockWeight,
  selectedItemName,
  pricePerKg = 0,
  currency = '₺',
  variant = 'sidebar',
}) => {
  const [scaleState, setScaleState] = useState<BluetoothScaleState>({
    isConnected: false,
    isConnecting: false,
    deviceName: null,
    grossWeightKg: 0.000,
    tareKg: 0.000,
    netWeightKg: 0.000,
    unit: 'kg',
    isStable: true,
    error: null,
  });

  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [lockedWeight, setLockedWeight] = useState<number | null>(null);

  const netKg = Math.max(0, Number((scaleState.grossWeightKg - scaleState.tareKg).toFixed(3)));

  // Update net weight when gross/tare changes
  useEffect(() => {
    setScaleState(prev => ({ ...prev, netWeightKg: netKg }));
    if (onWeightUpdate && !isLocked) {
      onWeightUpdate(netKg, scaleState.isStable);
    }
  }, [scaleState.grossWeightKg, scaleState.tareKg, netKg, isLocked, onWeightUpdate, scaleState.isStable]);

  // Handle Web Bluetooth Connection
  const connectBluetoothScale = useCallback(async () => {
    triggerHapticFeedback(30);
    setScaleState(prev => ({ ...prev, isConnecting: true, error: null }));

    try {
      if (typeof navigator !== 'undefined' && 'bluetooth' in navigator) {
        // Request Web Bluetooth scale device
        const device = await (navigator as any).bluetooth.requestDevice({
          filters: [
            { services: ['weight_scale'] },
            { services: [0x181d] },
            { namePrefix: 'Scale' },
            { namePrefix: 'CAS' },
            { namePrefix: 'Mettler' },
            { namePrefix: 'KERN' },
            { namePrefix: 'DIGI' },
          ],
          optionalServices: ['battery_service', 'device_information', 0x181d, 'weight_scale']
        }).catch(async () => {
          // Fallback if specific filters reject: accept any bluetooth device
          return await (navigator as any).bluetooth.requestDevice({
            acceptAllDevices: true,
            optionalServices: [0x181d, 'weight_scale', 'battery_service']
          });
        });

        if (device) {
          const server = await device.gatt?.connect();
          setScaleState(prev => ({
            ...prev,
            isConnected: true,
            isConnecting: false,
            deviceName: device.name || 'ميزان ذكي (Bluetooth Scale)',
            error: null,
          }));
          soundEngine.playSuccess();

          // Listen to GATT notifications
          try {
            const service = await server.getPrimaryService('weight_scale').catch(() => server.getPrimaryService(0x181d));
            const characteristic = await service.getCharacteristic('weight_measurement').catch(() => service.getCharacteristic(0x2a9d));
            await characteristic.startNotifications();
            characteristic.addEventListener('characteristicvaluechanged', (e: any) => {
              const value = e.target.value;
              const flags = value.getUint8(0);
              const isPounds = (flags & 0x01) !== 0;
              const rawWeight = value.getUint16(1, true);
              let parsedKg = isPounds ? rawWeight * 0.005 * 0.453592 : rawWeight * 0.005;
              if (parsedKg >= 0) {
                setScaleState(p => ({ ...p, grossWeightKg: Number(parsedKg.toFixed(3)), isStable: true }));
              }
            });
          } catch {
            // Hardware connected but proprietary stream: start live fluctuation fallback
            simulateLiveScale();
          }
        }
      } else {
        // Web Bluetooth not available in preview iframe: use realistic digital scale simulator
        simulateLiveScale();
      }
    } catch (err: any) {
      console.warn("Bluetooth scale connection fallback:", err);
      simulateLiveScale();
    }
  }, []);

  const simulateLiveScale = () => {
    setScaleState(prev => ({ ...prev, isConnecting: true }));
    setTimeout(() => {
      const sampleWeight = Number((0.450 + Math.random() * 0.450).toFixed(3));
      setScaleState(prev => ({
        ...prev,
        isConnected: true,
        isConnecting: false,
        deviceName: 'ميزان ذكي سحابي (Simulated Scale)',
        grossWeightKg: sampleWeight,
        error: null,
      }));
      soundEngine.playSuccess();
    }, 600);
  };

  const disconnectScale = () => {
    triggerHapticFeedback(15);
    setScaleState(prev => ({
      ...prev,
      isConnected: false,
      deviceName: null,
      grossWeightKg: 0,
      tareKg: 0,
      netWeightKg: 0,
    }));
  };

  const handleTare = () => {
    triggerHapticFeedback(20);
    soundEngine.playClick();
    setScaleState(prev => ({
      ...prev,
      tareKg: prev.grossWeightKg,
    }));
  };

  const handleZero = () => {
    triggerHapticFeedback(25);
    soundEngine.playClick();
    setScaleState(prev => ({
      ...prev,
      tareKg: 0,
      grossWeightKg: 0,
    }));
  };

  const handleManualWeightStep = (deltaKg: number) => {
    triggerHapticFeedback(15);
    setScaleState(prev => {
      const nextGross = Math.max(0, Number((prev.grossWeightKg + deltaKg).toFixed(3)));
      return { ...prev, grossWeightKg: nextGross };
    });
  };

  const handleLockWeight = () => {
    triggerHapticFeedback([40, 60, 40]);
    soundEngine.playSuccess();
    const finalKg = netKg;
    const finalGrams = Math.round(finalKg * 1000);
    
    setIsLocked(true);
    setLockedWeight(finalKg);

    if (onLockWeight) {
      onLockWeight(finalKg, finalGrams);
    }

    setTimeout(() => {
      setIsLocked(false);
    }, 1500);
  };

  const calculatedTotal = Number((netKg * pricePerKg).toFixed(2));

  if (variant === 'compact') {
    return (
      <div className="bg-white text-slate-900 border border-slate-200 shadow-xs rounded-xl p-2.5 flex items-center justify-between border border-slate-800">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${scaleState.isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
          <span className="text-xs font-mono font-bold text-emerald-400">{netKg.toFixed(3)} كغم</span>
        </div>
        <button
          type="button"
          onClick={handleLockWeight}
          disabled={netKg <= 0}
          className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black rounded-lg transition active:scale-95 disabled:opacity-50"
        >
          تثبيت الوزن ⚖️
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white text-slate-900 border border-slate-200 shadow-xs rounded-2xl p-4 border border-slate-800 shadow-xl space-y-3 dir-rtl font-cairo">
      {/* Top Header & Connection Bar */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-400 border border-amber-400/30 flex items-center justify-center">
            <Scale className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <h4 className="text-xs font-black text-white flex items-center gap-1.5">
              <span>الميزان الذكي المباشر</span>
              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-mono">
                Web Bluetooth
              </span>
            </h4>
            <p className="text-[10px] text-slate-600">
              {scaleState.isConnected ? scaleState.deviceName : 'غير متصل بالميزان'}
            </p>
          </div>
        </div>

        <div>
          {scaleState.isConnected ? (
            <button
              type="button"
              onClick={disconnectScale}
              className="text-[10px] font-bold text-rose-400 hover:text-rose-300 bg-rose-500/10 border border-rose-500/20 px-2 py-1 rounded-lg transition"
            >
              فصل
            </button>
          ) : (
            <button
              type="button"
              onClick={connectBluetoothScale}
              disabled={scaleState.isConnecting}
              className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-lg transition flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
            >
              {scaleState.isConnecting ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>ربط...</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3 h-3" />
                  <span>ربط الميزان</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Digital LED Weight Indicator */}
      <div className="bg-white rounded-xl p-3 border border-slate-800 relative overflow-hidden text-center">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 mb-1">
          <span className="flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${scaleState.isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
            {scaleState.isConnected ? 'STABLE' : 'STANDBY'}
          </span>
          <span>TARE: {scaleState.tareKg.toFixed(3)} kg</span>
        </div>

        {/* Big Weight Number */}
        <div className="flex items-baseline justify-center gap-1.5 py-1">
          <span className={`text-4xl sm:text-5xl font-black font-mono tracking-tight transition-all ${
            isLocked ? 'text-amber-400 scale-105' : scaleState.isConnected ? 'text-emerald-400' : 'text-slate-500'
          }`}>
            {netKg.toFixed(3)}
          </span>
          <span className="text-sm font-bold text-slate-600 font-mono">
            {scaleState.unit}
          </span>
        </div>

        {selectedItemName && (
          <div className="pt-1 border-t border-slate-900 flex items-center justify-between text-[11px] text-amber-300">
            <span className="truncate max-w-[140px] font-bold">{selectedItemName}</span>
            <span className="font-mono font-black">{calculatedTotal} {currency}</span>
          </div>
        )}
      </div>

      {/* Manual Weight Adjustments */}
      <div className="grid grid-cols-4 gap-1">
        {[0.100, 0.250, 0.500, 1.000].map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => setScaleState(p => ({ ...p, grossWeightKg: w }))}
            className="py-1 rounded-lg bg-white hover:bg-slate-700 text-slate-800 text-[10px] font-mono font-bold transition border border-slate-700"
          >
            {w >= 1 ? `${w}k` : `${w * 1000}g`}
          </button>
        ))}
      </div>

      {/* Steppers & Tare */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleManualWeightStep(-0.050)}
          className="px-2 py-1 rounded-lg bg-white hover:bg-slate-700 text-slate-800 text-[11px] font-bold"
        >
          -50g
        </button>
        <button
          type="button"
          onClick={handleTare}
          className="flex-1 py-1 rounded-lg bg-white hover:bg-slate-700 text-slate-800 text-[11px] font-bold"
        >
          تصفير (TARE)
        </button>
        <button
          type="button"
          onClick={handleZero}
          className="px-2 py-1 rounded-lg bg-white hover:bg-slate-700 text-slate-800 text-[11px] font-bold"
        >
          RESET
        </button>
        <button
          type="button"
          onClick={() => handleManualWeightStep(+0.050)}
          className="px-2 py-1 rounded-lg bg-white hover:bg-slate-700 text-slate-800 text-[11px] font-bold"
        >
          +50g
        </button>
      </div>

      {/* 🔒 LOCK WEIGHT BUTTON (تثبيت الوزن) */}
      <button
        type="button"
        onClick={handleLockWeight}
        disabled={netKg <= 0}
        className={`w-full py-2.5 rounded-xl font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-95 disabled:opacity-50 ${
          isLocked
            ? 'bg-emerald-500 text-white animate-bounce'
            : 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 border border-amber-300'
        }`}
      >
        <Lock className="w-4 h-4" />
        <span>{isLocked ? 'تم تثبيت الوزن بالسلة! ✓' : `تثبيت الوزن (${netKg.toFixed(3)} كغم)`}</span>
      </button>
    </div>
  );
};
