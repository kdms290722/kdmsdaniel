import { Calculator, CalendarDays, QrCode, RefreshCw, Settings, Share2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CalculatorModal } from '@/src/components/CalculatorModal';
import { HistoryPanel } from '@/src/components/HistoryPanel';
import {
  InstallProgressModal,
  type InstallModalStage,
} from '@/src/components/InstallProgressModal';
import { LiveChartPanel } from '@/src/components/LiveChartPanel';
import { MarketSection } from '@/src/components/MarketSection';
import { OfflineBanner } from '@/src/components/OfflineBanner';
import { QrShareModal } from '@/src/components/QrShareModal';
import { SettingsModal } from '@/src/components/SettingsModal';
import { SpreadPanel } from '@/src/components/SpreadPanel';
import { StarfieldBackground } from '@/src/components/StarfieldBackground';
import { Toast } from '@/src/components/Toast';
import { TopBar } from '@/src/components/TopBar';
import { WelcomeAdModal } from '@/src/components/WelcomeAdModal';
import { DEFAULT_CONFIG, THEME_BASES } from '@/src/config/constants';
import { useLiveBtc } from '@/src/hooks/useLiveBtc';
import { useLiveP2p } from '@/src/hooks/useLiveP2p';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';
import { useRatesMonitor } from '@/src/hooks/useRatesMonitor';
import type { ChartPoint } from '@/src/types/extras';
import type { BcvOverride, MonitorConfig, UsageMetrics } from '@/src/types/rates';
import {
  clearChartPoints,
  loadChartPoints,
  loadWaContacts,
  loadWaTemplate,
  renderWaTemplate,
  saveChartPoints,
} from '@/src/utils/extrasStorage';
import {
  applyThemeCssVars,
  fmtBs,
  fmtDateTimeVE,
  fmtPct,
  fmtTimeVE,
  fmtUsd,
  getCaracasDayKey,
  normalizeWhatsAppPhone,
} from '@/src/utils/format';
import { shareSummaryCardPng } from '@/src/utils/shareImage';
import {
  loadConfig,
  loadMetrics,
  loadWaPhone,
  resetConfigAndOverride,
  saveBcvOverride,
  saveConfig,
  saveMetrics,
} from '@/src/utils/storage';

export default function App() {
  const [config, setConfig] = useState<MonitorConfig>(() => loadConfig());
  const [accentRgb, setAccentRgb] = useState<[number, number, number]>([16, 185, 129]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [installModalStage, setInstallModalStage] = useState<InstallModalStage>('downloading');
  const [welcomeAdOpen, setWelcomeAdOpen] = useState(false);
  const [clockText, setClockText] = useState(() => fmtDateTimeVE());
  const [dayKey, setDayKey] = useState(() => getCaracasDayKey());
  const [metrics, setMetrics] = useState<UsageMetrics>(() => loadMetrics());
  const [chartPoints, setChartPoints] = useState<ChartPoint[]>(() => loadChartPoints());
  const lastChartSavedRef = useRef<{ ts: number; usdt: number | null; brecha: number | null }>({
    ts: 0,
    usdt: null,
    brecha: null,
  });

  const toastTimerRef = useRef<number | null>(null);
  const visitLoggedRef = useRef(false);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 1700);
  }, []);

  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();

  const [p2pRefreshTick, setP2pRefreshTick] = useState(0);
  const liveBtc = useLiveBtc(config.pauseHidden);
  const liveP2p = useLiveP2p(config.p2pRows, config.pauseHidden, p2pRefreshTick);

  const {
    rates,
    corteMode,
    override,
    history,
    isSyncing,
    isInitialLoading,
    flashUsdt,
    flashBcv,
    useLiveBcv,
    todayLabel,
    yesterdayLabel,
    syncRates,
    toggleCorteBCV,
    applyManualOverride,
    removeManualOverride,
    handleClearHistory,
    handleClearCacheAndHistory,
    resetCorte,
  } = useRatesMonitor({ config, onNotify: notify });

  const mergedRates = {
    ...rates,
    usdtSell: liveP2p.usdtSell ?? rates.usdtSell,
    fuenteP2P: liveP2p.usdtSell !== null ? liveP2p.fuenteP2P : rates.fuenteP2P,
    ok: liveP2p.usdtSell !== null ? liveP2p.ok : rates.ok,
    statusText: liveP2p.usdtSell !== null ? (liveP2p.ok ? 'En vivo' : 'Respaldo') : rates.statusText,
    p2pSampleCount: liveP2p.sampleCount ?? rates.p2pSampleCount,
    p2pMinPrice: liveP2p.minPrice ?? rates.p2pMinPrice,
    p2pMaxPrice: liveP2p.maxPrice ?? rates.p2pMaxPrice,
  };

  const brechaUsdRatio =
    mergedRates.usdtSell && mergedRates.usd && mergedRates.usd > 0
      ? (mergedRates.usdtSell - mergedRates.usd) / mergedRates.usd
      : null;
  const brechaUsdPct = brechaUsdRatio !== null ? brechaUsdRatio * 100 : null;
  const brechaEurRatio =
    mergedRates.usdtSell && mergedRates.eur && mergedRates.eur > 0
      ? (mergedRates.usdtSell - mergedRates.eur) / mergedRates.eur
      : null;

  // Record live chart points on price changes (or every 30s heartbeat)
  useEffect(() => {
    const usdt = mergedRates.usdtSell;
    if (!usdt || !Number.isFinite(usdt)) return;
    const now = Date.now();
    const last = lastChartSavedRef.current;
    const changed = last.usdt !== usdt || (brechaUsdPct !== null && Math.abs((last.brecha ?? 0) - brechaUsdPct) >= 0.01);
    const heartbeat = now - last.ts >= 30_000;
    if (!changed && !heartbeat) return;

    lastChartSavedRef.current = { ts: now, usdt, brecha: brechaUsdPct };
    const point: ChartPoint = {
      ts: now,
      time: fmtTimeVE(new Date(now)),
      usdt,
      brechaUsdPct,
      dayKey: getCaracasDayKey(new Date(now)),
    };
    setChartPoints((prev) => {
      const todayKey = point.dayKey;
      const filtered = prev.filter((p) => p.dayKey === todayKey);
      const next = [...filtered, point].slice(-180);
      saveChartPoints(next);
      return next;
    });
  }, [mergedRates.usdtSell, brechaUsdPct]);

  const handleClearChart = useCallback(() => {
    clearChartPoints();
    lastChartSavedRef.current = { ts: 0, usdt: null, brecha: null };
    setChartPoints([]);
    notify('Gráfica limpiada');
  }, [notify]);

  const handleQuickShareImage = useCallback(async () => {
    const savedPhone = loadWaPhone();
    const fallbackContact = loadWaContacts()[0]?.phone || '';
    const targetPhone = normalizeWhatsAppPhone(savedPhone || fallbackContact);

    const usdRateTxt = `${fmtBs(mergedRates.usd, config.decimals)} Bs`;
    const eurRateTxt = `${fmtBs(mergedRates.eur, config.decimals)} Bs`;
    const usdtRateTxt = `${fmtBs(mergedRates.usdtSell, config.decimals)} Bs`;
    const dateLabel = mergedRates.etiquetaBCV || 'Hoy';

    const waText = renderWaTemplate(loadWaTemplate(), {
      fecha: dateLabel,
      bcv: usdRateTxt,
      euro: eurRateTxt,
      usdt: usdtRateTxt,
      btc: fmtUsd(liveBtc.price),
      brecha: fmtPct(brechaUsdRatio),
      monto: '1 divisa',
    });

    const result = await shareSummaryCardPng(
      {
        title: 'Resumen de Tasas',
        dateLabel,
        timeLabel: fmtTimeVE(),
        usdRate: usdRateTxt,
        eurRate: eurRateTxt,
        usdtRate: usdtRateTxt,
        brechaUsd: fmtPct(brechaUsdRatio),
        brechaEur: fmtPct(brechaEurRatio),
        btcPrice: fmtUsd(liveBtc.price),
        accentHex: config.accent,
        bgCanvasHex: THEME_BASES[config.theme].canvas,
      },
      { waPhone: targetPhone, waText }
    );
    if (result === 'shared') {
      notify(
        targetPhone
          ? `Imagen lista · Selecciona WhatsApp (+${targetPhone})`
          : 'Imagen lista para compartir en WhatsApp'
      );
    } else if (result === 'downloaded_and_opened_wa') {
      notify(`Imagen descargada · Abriendo WhatsApp (+${targetPhone})`);
    } else if (result === 'downloaded') {
      notify('Imagen descargada · Guarda tu número en Contactos');
    } else if (result === 'error') {
      notify('No se pudo generar la imagen');
    }
  }, [brechaEurRatio, brechaUsdRatio, config.accent, config.decimals, config.theme, liveBtc.price, mergedRates, notify]);

  const handleManualRefresh = useCallback(() => {
    setP2pRefreshTick((n) => n + 1);
    void syncRates({ manual: true });
  }, [syncRates]);

  // Apply dynamic theme CSS variables whenever appearance changes
  useEffect(() => {
    const rgb = applyThemeCssVars(config.theme, config.accent, config.cardTint);
    setAccentRgb(rgb);
  }, [config.theme, config.accent, config.cardTint]);

  // Increment local visit counter once per mount
  useEffect(() => {
    if (visitLoggedRef.current) return;
    visitLoggedRef.current = true;
    setMetrics((prev) => {
      const next = { ...prev, visits: prev.visits + 1 };
      saveMetrics(next);
      return next;
    });
  }, []);

  // Live Venezuelan clock & automatic daily rollover
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setClockText(fmtDateTimeVE(now));
      const currentKey = getCaracasDayKey(now);
      setDayKey((prev) => (prev === currentKey ? prev : currentKey));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleCopy = useCallback(
    (label: string, text: string) => {
      if (!text || text.includes('--')) {
        notify(`Sin dato de ${label}`);
        return;
      }
      navigator.clipboard
        ?.writeText(text)
        .then(() => {
          if (config.vibrate && navigator.vibrate) {
            navigator.vibrate(20);
          }
          notify(`Copiado ${label}`);
        })
        .catch(() => {
          notify('No se pudo copiar al portapapeles');
        });
    },
    [config.vibrate, notify]
  );

  const handleUpdateConfig = useCallback(
    (partial: Partial<MonitorConfig>) => {
      setConfig((prev) => {
        const next = { ...prev, ...partial };
        saveConfig(next);
        return next;
      });
    },
    []
  );

  const handleOpenCalculator = useCallback(() => {
    setCalcOpen(true);
    setMetrics((prev) => {
      const next = { ...prev, calcOpens: prev.calcOpens + 1 };
      saveMetrics(next);
      return next;
    });
  }, []);

  const handleImportJson = useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as {
          config?: Partial<MonitorConfig>;
          overrideBCV?: BcvOverride | null;
        };
        const incomingCfg = parsed?.config ?? (parsed as Partial<MonitorConfig>);
        const merged = { ...DEFAULT_CONFIG, ...incomingCfg };
        saveConfig(merged);
        setConfig(merged);

        if (
          parsed?.overrideBCV &&
          Number.isFinite(Number(parsed.overrideBCV.usd)) &&
          Number(parsed.overrideBCV.usd) > 0 &&
          Number.isFinite(Number(parsed.overrideBCV.eur)) &&
          Number(parsed.overrideBCV.eur) > 0
        ) {
          saveBcvOverride({
            usd: Number(parsed.overrideBCV.usd),
            eur: Number(parsed.overrideBCV.eur),
          });
          applyManualOverride(Number(parsed.overrideBCV.usd), Number(parsed.overrideBCV.eur));
        }

        notify('Configuración importada');
      } catch {
        notify('JSON inválido');
      }
    },
    [applyManualOverride, notify]
  );

  const handleResetAll = useCallback(() => {
    resetConfigAndOverride();
    setConfig({ ...DEFAULT_CONFIG });
    resetCorte(DEFAULT_CONFIG.defaultCorte);
    notify('Valores restaurados');
  }, [notify, resetCorte]);

  // Show welcome ad once per session when entering from a phone
  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const isMobileDevice =
      /android|iphone|ipad|ipod|mobile|windows phone/i.test(ua) ||
      window.matchMedia('(max-width: 768px)').matches;
    if (!isMobileDevice) return;

    const key = 'kdms_mobile_ad_shown';
    try {
      if (window.sessionStorage.getItem(key) === '1') return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // ignore sessionStorage errors
    }
    setWelcomeAdOpen(true);
  }, []);

  const handleCloseWelcomeAd = useCallback(() => {
    setWelcomeAdOpen(false);
  }, []);

  const handleInstallClick = useCallback(async () => {
    setWelcomeAdOpen(false);
    if (isInstalled) {
      setInstallModalStage('installed');
      setInstallModalOpen(true);
      return;
    }

    setInstallModalStage('downloading');
    setInstallModalOpen(true);

    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setInstallModalStage('installed');
        notify('Monitor de Tasas instalado');
      } else {
        setInstallModalOpen(false);
      }
    }
  }, [install, isInstallable, isInstalled, notify]);

  const showInstallAction = !isInstalled;
  const installLabel = 'Instalar APK';
  const compact = config.density === 'compact';

  return (
    <div className="min-h-dvh flex flex-col relative">
      <StarfieldBackground enabled={config.stars} rgb={accentRgb} />

      <TopBar
        onOpenCalculator={handleOpenCalculator}
        onRefresh={handleManualRefresh}
        onShare={() => void handleQuickShareImage()}
        onOpenSettings={() => setSettingsOpen(true)}
        isSyncing={isSyncing || liveP2p.isUpdating}
        showInstallAction={showInstallAction}
        installLabel={installLabel}
        onInstallClick={() => void handleInstallClick()}
      />

      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-2.5 pb-6 sm:pt-5 sm:pb-8 flex flex-col gap-6">
        {/* Quiet workspace metadata & action toolbar */}
        <section
          aria-label="Controles del monitor"
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-white/10"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-2.5">
              <h1 className="text-lg sm:text-3xl font-bold tracking-tight text-white">
                Tasas de cambio
              </h1>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleOpenCalculator}
                  aria-label="Abrir calculadora"
                  title="Calculadora rápida"
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-2 sm:px-3 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-white text-xs font-semibold hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <Calculator className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Calc</span>
                  <span className="hidden sm:inline">Calculadora</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  aria-label="Mostrar código QR de la app"
                  title="Ver QR para escanear"
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-white hover:border-[var(--accent)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <QrCode className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                  <span>QR</span>
                </button>
              </div>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
              <span className="hidden sm:inline text-white font-medium">
                {rates.statusText}
              </span>
              <span className="sm:hidden text-white font-medium font-sans">Fecha-Hora:</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span>{clockText}</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline">Corte {rates.etiquetaBCV}</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline">Auto {config.intervalMs / 1000}s</span>
            </p>
          </div>

          <div className="hidden sm:flex flex-wrap items-center gap-2">

            <div
              className="hidden sm:inline-flex items-center gap-0.5 p-0.5 min-h-[40px] rounded-lg border border-white/15 bg-[var(--surface-input)] shrink-0"
              role="group"
              aria-label="Seleccionar día de tasa BCV"
              data-day={dayKey}
            >
              <button
                type="button"
                onClick={() => toggleCorteBCV(true)}
                aria-pressed={useLiveBcv}
                className={`inline-flex items-center gap-1.5 h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  useLiveBcv
                    ? 'bg-[var(--accent-soft-strong)] text-white border border-[var(--accent-border)]'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
                title={`Tasa BCV de hoy (${todayLabel})`}
              >
                <CalendarDays className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Hoy · {todayLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleCorteBCV(false)}
                aria-pressed={!useLiveBcv}
                className={`inline-flex items-center h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !useLiveBcv
                    ? 'bg-[var(--accent-soft-strong)] text-white border border-[var(--accent-border)]'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
                title={`Tasa BCV de ayer (${yesterdayLabel})`}
              >
                <span>Ayer · {yesterdayLabel}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleQuickShareImage()}
              aria-label="Enviar imagen a mi WhatsApp"
              title="Enviar imagen a mi WhatsApp"
              className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 hover:border-[var(--accent-border)] transition-colors shrink-0 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleManualRefresh}
              aria-label="Sincronizar tasas ahora"
              className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 hover:border-[var(--accent-border)] transition-colors shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${isSyncing || liveP2p.isUpdating ? 'animate-spin text-[var(--accent)]' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Abrir configuración"
              className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 hover:border-[var(--accent-border)] transition-colors shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        <MarketSection
          rates={mergedRates}
          btcPrice={liveBtc.price}
          btcDirection={liveBtc.direction}
          btcTickCount={liveBtc.tickCount}
          btcSource={liveBtc.source}
          decimals={config.decimals}
          p2pRows={config.p2pRows}
          compact={compact}
          isLoading={isInitialLoading && liveP2p.usdtSell === null}
          flashEnabled={config.flash}
          flashUsdt={liveP2p.tickCount > 0 ? liveP2p.tickCount : flashUsdt}
          usdtDirection={liveP2p.direction}
          flashBcv={flashBcv}
          onCopy={handleCopy}
          onRefresh={handleManualRefresh}
          onChangeP2pRows={(rows) => {
            if (rows === config.p2pRows) return;
            handleUpdateConfig({ p2pRows: rows });
            notify(`Promedio P2P: Top ${rows} anuncios`);
          }}
          isSyncing={isSyncing || liveP2p.isUpdating}
        />

        <LiveChartPanel
          points={chartPoints}
          decimals={config.decimals}
          compact={compact}
          onClear={handleClearChart}
        />

        {config.brecha && (
          <SpreadPanel rates={mergedRates} decimals={config.decimals} compact={compact} />
        )}

        {config.history && (
          <HistoryPanel
            entries={history}
            decimals={config.decimals}
            compact={compact}
            onClear={handleClearHistory}
          />
        )}
      </main>

      <footer className="relative z-10 border-t border-white/10 mt-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
            <span>Monitor de Tasas</span>
            <span aria-hidden="true">·</span>
            <span>{rates.timestamp}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
            <span>{metrics.visits.toLocaleString('es-VE')} visitas</span>
            <span aria-hidden="true">·</span>
            <span>{metrics.calcOpens.toLocaleString('es-VE')} usos de calculadora</span>
          </div>
        </div>
      </footer>

      <CalculatorModal
        open={calcOpen}
        rates={mergedRates}
        btcPrice={liveBtc.price}
        decimals={config.decimals}
        accentHex={config.accent}
        bgCanvasHex={THEME_BASES[config.theme].canvas}
        onClose={() => setCalcOpen(false)}
        onCopy={handleCopy}
        onNotify={notify}
      />

      <SettingsModal
        open={settingsOpen}
        config={config}
        override={override}
        rates={{
          ...mergedRates,
          btc: liveBtc.price,
          btcSource: liveBtc.source,
        }}
        historyCount={history.length}
        corteMode={corteMode}
        onClose={() => setSettingsOpen(false)}
        onUpdateConfig={handleUpdateConfig}
        onApplyOverride={applyManualOverride}
        onClearOverride={removeManualOverride}
        onImportJson={handleImportJson}
        onClearCache={handleClearCacheAndHistory}
        onResetAll={handleResetAll}
        onCopy={handleCopy}
        onNotify={notify}
      />

      <WelcomeAdModal
        open={welcomeAdOpen}
        onClose={handleCloseWelcomeAd}
        onInstall={() => void handleInstallClick()}
      />
      <InstallProgressModal
        open={installModalOpen}
        isIOS={isIOS}
        isInIframe={isInIframe}
        isNativeReady={isInstallable}
        stage={installModalStage}
        onStageChange={setInstallModalStage}
        onConfirmInstall={() => void handleInstallClick()}
        onClose={() => setInstallModalOpen(false)}
      />
      <QrShareModal
        open={qrOpen}
        url="https://monitorkdms.ai.studio/"
        accentHex={config.accent}
        bgCanvasHex={THEME_BASES[config.theme].canvas}
        onClose={() => setQrOpen(false)}
        onNotify={notify}
      />
      <OfflineBanner />
      <Toast message={toastMsg} />
    </div>
  );
}
