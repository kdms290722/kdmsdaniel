import {
  ArrowLeftRight,
  Check,
  Copy,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CALC_PRESETS } from '@/src/config/constants';
import type { WaContact } from '@/src/types/extras';
import type { DecimalPlaces, RatesState } from '@/src/types/rates';
import {
  DEFAULT_WA_TEMPLATE,
  loadWaContacts,
  loadWaTemplate,
  renderWaTemplate,
  saveWaContacts,
  saveWaTemplate,
} from '@/src/utils/extrasStorage';
import {
  fmtBs,
  fmtPct,
  fmtTimeVE,
  fmtUsd,
  normalizeWhatsAppPhone,
} from '@/src/utils/format';
import { openWhatsAppChat, shareSummaryCardPng } from '@/src/utils/shareImage';
import { clearWaPhone, loadWaPhone, saveWaPhone } from '@/src/utils/storage';

interface CalculatorModalProps {
  open: boolean;
  rates: RatesState;
  btcPrice: number | null;
  decimals: DecimalPlaces;
  accentHex: string;
  bgCanvasHex: string;
  onClose: () => void;
  onCopy: (label: string, text: string) => void;
  onNotify: (msg: string) => void;
}

type CalcTab = 'calc' | 'contacts' | 'template';

const TEMPLATE_TOKENS = ['{fecha}', '{monto}', '{bcv}', '{euro}', '{usdt}', '{btc}', '{brecha}'] as const;

export function CalculatorModal({
  open,
  rates,
  btcPrice,
  decimals,
  accentHex,
  bgCanvasHex,
  onClose,
  onCopy,
  onNotify,
}: CalculatorModalProps) {
  const [tab, setTab] = useState<CalcTab>('calc');
  const [amountInput, setAmountInput] = useState('1');
  const [activePreset, setActivePreset] = useState<number | null>(1);
  const [inverseMode, setInverseMode] = useState(false);

  const [phoneInput, setPhoneInput] = useState('');
  const [savedPhone, setSavedPhone] = useState('');
  const [contacts, setContacts] = useState<WaContact[]>([]);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');

  const [template, setTemplate] = useState(DEFAULT_WA_TEMPLATE);

  useEffect(() => {
    if (open) {
      const saved = loadWaPhone();
      setSavedPhone(saved);
      if (saved) setPhoneInput(`+${saved}`);
      setContacts(loadWaContacts());
      setTemplate(loadWaTemplate());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const parsedAmount = Number(amountInput);
  const amount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;

  const calcValue = (rate: number | null) => {
    if (!rate || rate <= 0) return null;
    return inverseMode ? amount / rate : amount * rate;
  };

  const usdVal = calcValue(rates.usd);
  const eurVal = calcValue(rates.eur);
  const usdtVal = calcValue(rates.usdtSell);

  const usdTxt = inverseMode ? `USD ${fmtBs(usdVal, decimals)}` : `${fmtBs(usdVal, decimals)} Bs`;
  const eurTxt = inverseMode ? `EUR ${fmtBs(eurVal, decimals)}` : `${fmtBs(eurVal, decimals)} Bs`;
  const usdtTxt = inverseMode
    ? `USDT ${fmtBs(usdtVal, decimals)}`
    : `${fmtBs(usdtVal, decimals)} Bs`;

  const eurDiffRatio =
    rates.usd && rates.eur ? (rates.eur - rates.usd) / rates.usd : null;
  const usdtDiffRatio =
    rates.usd && rates.usdtSell ? (rates.usdtSell - rates.usd) / rates.usd : null;
  const brechaEurRatio =
    rates.eur && rates.usdtSell ? (rates.usdtSell - rates.eur) / rates.eur : null;

  const amountLabel = inverseMode ? `${fmtBs(amount, 2)} Bs` : `${amount} divisa`;

  const summaryText = renderWaTemplate(template, {
    fecha: rates.etiquetaBCV || 'Hoy',
    bcv: usdTxt,
    euro: eurTxt,
    usdt: usdtTxt,
    btc: fmtUsd(btcPrice),
    brecha: fmtPct(usdtDiffRatio),
    monto: amountLabel,
  });

  const handleSavePhone = () => {
    const digits = normalizeWhatsAppPhone(phoneInput);
    if (!digits || digits.length < 8) {
      onNotify('Número de WhatsApp inválido');
      return;
    }
    saveWaPhone(digits);
    setSavedPhone(digits);
    setPhoneInput(`+${digits}`);
    onNotify('Número guardado');
  };

  const handleDeletePhone = () => {
    clearWaPhone();
    setSavedPhone('');
    setPhoneInput('');
    onNotify('Número borrado');
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newContactName.trim();
    const digits = normalizeWhatsAppPhone(newContactPhone);
    if (!name) {
      onNotify('Escribe un nombre para el contacto');
      return;
    }
    if (!digits || digits.length < 8) {
      onNotify('Número de WhatsApp inválido');
      return;
    }
    const next: WaContact[] = [
      { id: `${Date.now()}`, name, phone: digits },
      ...contacts,
    ];
    setContacts(next);
    saveWaContacts(next);
    setNewContactName('');
    setNewContactPhone('');
    onNotify(`Contacto "${name}" guardado`);
  };

  const handleDeleteContact = (id: string) => {
    const next = contacts.filter((c) => c.id !== id);
    setContacts(next);
    saveWaContacts(next);
    onNotify('Contacto eliminado');
  };

  const handleSelectContact = (c: WaContact) => {
    saveWaPhone(c.phone);
    setSavedPhone(c.phone);
    setPhoneInput(`+${c.phone}`);
    setTab('calc');
    onNotify(`Seleccionado: ${c.name}`);
  };

  const handleTemplateChange = (nextTpl: string) => {
    setTemplate(nextTpl);
    saveWaTemplate(nextTpl);
  };

  const handleInsertToken = (token: string) => {
    const next = template ? `${template} ${token}` : token;
    handleTemplateChange(next);
  };

  const handleSetPrincipalPhone = (digits: string, label?: string) => {
    saveWaPhone(digits);
    setSavedPhone(digits);
    setPhoneInput(`+${digits}`);
    onNotify(label ? `Principal para imagen: ${label}` : `Número principal: +${digits}`);
  };

  const handleSendWhatsApp = (overridePhone?: string) => {
    const digits = normalizeWhatsAppPhone(overridePhone || phoneInput || savedPhone);
    if (!digits || digits.length < 8) {
      onNotify('Escribe o elige un número primero');
      return;
    }
    saveWaPhone(digits);
    setSavedPhone(digits);
    setPhoneInput(`+${digits}`);
    onCopy('resumen', summaryText);

    openWhatsAppChat(digits, summaryText);
    onNotify('Abriendo WhatsApp · Resumen copiado');
  };

  const handleShareImage = async () => {
    const targetPhone = normalizeWhatsAppPhone(
      phoneInput || savedPhone || contacts[0]?.phone || ''
    );
    const result = await shareSummaryCardPng(
      {
        title: inverseMode ? 'Cálculo en Divisas' : 'Resumen de Tasas',
        dateLabel: rates.etiquetaBCV || 'Hoy',
        timeLabel: fmtTimeVE(),
        usdRate: `${fmtBs(rates.usd, decimals)} Bs`,
        eurRate: `${fmtBs(rates.eur, decimals)} Bs`,
        usdtRate: `${fmtBs(rates.usdtSell, decimals)} Bs`,
        brechaUsd: fmtPct(usdtDiffRatio),
        brechaEur: fmtPct(brechaEurRatio),
        btcPrice: fmtUsd(btcPrice),
        amountLabel: amount !== 1 || inverseMode ? amountLabel : undefined,
        usdConverted: amount !== 1 || inverseMode ? usdTxt : undefined,
        eurConverted: amount !== 1 || inverseMode ? eurTxt : undefined,
        usdtConverted: amount !== 1 || inverseMode ? usdtTxt : undefined,
        accentHex,
        bgCanvasHex,
      },
      { waPhone: targetPhone, waText: summaryText }
    );
    if (result === 'shared') {
      onNotify(
        targetPhone
          ? `Imagen lista · Selecciona WhatsApp (+${targetPhone})`
          : 'Imagen lista para compartir en WhatsApp'
      );
    } else if (result === 'downloaded_and_opened_wa') {
      onNotify(`Imagen descargada · Abriendo WhatsApp (+${targetPhone})`);
    } else if (result === 'downloaded') {
      onNotify('Imagen descargada · Guarda tu número en Contactos');
    } else if (result === 'error') {
      onNotify('No se pudo generar la imagen');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calc-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--accent-border)] bg-[var(--surface-modal)] shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 shrink-0">
          <div>
            <h2 id="calc-modal-title" className="text-lg font-semibold text-slate-100">
              Calculadora rápida
            </h2>
            <p className="text-xs text-slate-400">
              {inverseMode ? 'Convirtiendo Bolívares a divisas' : 'Convirtiendo divisas a Bolívares'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar calculadora"
            className="w-10 h-10 rounded-lg border border-white/12 bg-[var(--surface-input)] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean segmented tabs */}
        <div className="px-5 pt-3.5 shrink-0">
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-input)] border border-white/10"
            role="tablist"
          >
            {(
              [
                ['calc', 'Cálculo'],
                ['contacts', `Contactos (${contacts.length})`],
                ['template', 'Plantilla'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`h-9 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === key
                    ? 'bg-[var(--accent-soft)] text-white border border-[var(--accent-border)]'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-5">
          {tab === 'calc' && (
            <>
              {/* Amount input & direction switch */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2.5">
                  <label htmlFor="calc-amount-input" className="sr-only">
                    Monto a convertir
                  </label>
                  <input
                    id="calc-amount-input"
                    type="number"
                    step="any"
                    min="0"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setActivePreset(null);
                    }}
                    placeholder="0.00"
                    className="flex-1 h-12 rounded-xl border border-white/15 bg-[var(--surface-input)] px-4 font-mono tabular-nums text-xl font-semibold text-white outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setInverseMode((v) => {
                        const next = !v;
                        onNotify(next ? 'Modo: Bs → Divisa' : 'Modo: Divisa → Bs');
                        return next;
                      });
                    }}
                    className="h-12 px-3.5 rounded-xl border border-white/15 bg-[var(--surface-input)] text-slate-200 hover:border-[var(--accent-border)] inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    title="Invertir sentido de conversión"
                  >
                    <ArrowLeftRight className="w-4 h-4 text-[var(--accent)]" />
                    <span>{inverseMode ? 'Bs → $' : '$ → Bs'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {CALC_PRESETS.map((val) => {
                    const isActive = activePreset === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setAmountInput(String(val));
                          setActivePreset(val);
                        }}
                        className={`h-9 rounded-lg border font-mono tabular-nums text-xs font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-white'
                            : 'border-white/12 bg-[var(--surface-input)] text-slate-300 hover:text-white'
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Conversion results */}
              <div className="rounded-xl border border-white/10 bg-[var(--surface-input)] divide-y divide-white/10">
                <button
                  type="button"
                  onClick={() => onCopy('BCV Dólar', usdTxt)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors text-left cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-400">BCV Dólar · Base</p>
                    <p className="font-mono tabular-nums text-xs text-slate-500 mt-0.5">
                      Tasa {fmtBs(rates.usd, decimals)} Bs
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-lg font-semibold text-white whitespace-nowrap">
                    {usdTxt}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onCopy('BCV Euro', eurTxt)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors text-left cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      BCV Euro ·{' '}
                      <span className="font-mono tabular-nums text-[var(--accent)]">
                        {fmtPct(eurDiffRatio, 1)}
                      </span>
                    </p>
                    <p className="font-mono tabular-nums text-xs text-slate-500 mt-0.5">
                      Tasa {fmtBs(rates.eur, decimals)} Bs
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-lg font-semibold text-white whitespace-nowrap">
                    {eurTxt}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onCopy('USDT/VES', usdtTxt)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors text-left cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      USDT/VES ·{' '}
                      <span className="font-mono tabular-nums text-[var(--accent)]">
                        {fmtPct(usdtDiffRatio, 1)}
                      </span>
                    </p>
                    <p className="font-mono tabular-nums text-xs text-slate-500 mt-0.5">
                      Tasa {fmtBs(rates.usdtSell, decimals)} Bs
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-lg font-semibold text-[var(--accent)] whitespace-nowrap">
                    {usdtTxt}
                  </span>
                </button>
              </div>

              {/* Quick WhatsApp send + image download */}
              <div className="pt-3 border-t border-white/10 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-200">WhatsApp y Estados</span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {savedPhone ? `+${savedPhone}` : 'Sin guardar'}
                  </span>
                </div>

                {contacts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {contacts.slice(0, 4).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectContact(c)}
                        className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                          savedPhone === c.phone
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-white'
                            : 'border-white/12 bg-[var(--surface-input)] text-slate-300 hover:text-white'
                        }`}
                      >
                        <User className="w-3 h-3 text-[var(--accent)]" aria-hidden="true" />
                        <span className="truncate max-w-[110px]">{c.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <label htmlFor="wa-phone-input" className="sr-only">
                    Número de WhatsApp
                  </label>
                  <input
                    id="wa-phone-input"
                    type="tel"
                    inputMode="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+584120000000"
                    className="flex-1 h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 font-mono tabular-nums text-sm text-white outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={handleSavePhone}
                    className="h-10 px-3 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-slate-100 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Guardar
                  </button>
                  <button
                    type="button"
                    onClick={handleDeletePhone}
                    aria-label="Borrar número guardado"
                    className="h-10 w-10 rounded-lg border border-white/12 bg-[var(--surface-input)] text-slate-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendWhatsApp()}
                    className="h-11 px-3 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-transform active:scale-[0.99] whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareImage()}
                    title={
                      savedPhone
                        ? `Enviar imagen a +${savedPhone}`
                        : 'Enviar imagen a tu WhatsApp'
                    }
                    className="h-11 px-3 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-white hover:border-[var(--accent)] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    <span>Estado</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy('resumen', summaryText)}
                    className="h-11 px-3 rounded-lg border border-white/15 bg-[var(--surface-input)] text-slate-200 hover:border-[var(--accent-border)] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Copiar</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'contacts' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2 pb-4 border-b border-white/10">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-200">
                    Mi número para enviar imagen
                  </span>
                  <span className="font-mono tabular-nums text-[var(--accent)]">
                    {savedPhone ? `+${savedPhone}` : 'Sin guardar'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="wa-principal-input" className="sr-only">
                    Número principal de WhatsApp
                  </label>
                  <input
                    id="wa-principal-input"
                    type="tel"
                    inputMode="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+584120000000"
                    className="flex-1 h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 font-mono tabular-nums text-sm text-white outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={handleSavePhone}
                    className="h-10 px-3 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-slate-100 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Guardar
                  </button>
                  {savedPhone && (
                    <button
                      type="button"
                      onClick={handleDeletePhone}
                      aria-label="Borrar número principal"
                      className="h-10 w-10 rounded-lg border border-white/12 bg-[var(--surface-input)] text-slate-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleAddContact} className="flex flex-col gap-2.5">
                <p className="text-xs font-semibold text-slate-300">Agregar contacto frecuente</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={28}
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                    placeholder="Nombre (ej. Tienda Centro)"
                    className="h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 text-sm text-white outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={newContactPhone}
                    onChange={(e) => setNewContactPhone(e.target.value)}
                    placeholder="+584120000000"
                    className="h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 font-mono tabular-nums text-sm text-white outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Guardar contacto</span>
                </button>
              </form>

              <div className="border-t border-white/10 pt-3">
                {contacts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    Todavía no tienes contactos guardados. Agrega los números a los que envías tasas con frecuencia.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {contacts.map((c) => {
                      const isPrincipal = savedPhone === c.phone;
                      return (
                        <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => handleSelectContact(c)}
                            className="min-w-0 text-left flex-1 cursor-pointer hover:opacity-90"
                          >
                            <p className="text-sm font-semibold text-white truncate">{c.name}</p>
                            <p className="text-xs font-mono tabular-nums text-slate-400">
                              +{c.phone}
                              {isPrincipal && (
                                <span className="ml-2 font-sans text-[var(--accent)]">· Principal</span>
                              )}
                            </p>
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSetPrincipalPhone(c.phone, c.name)}
                              aria-label={
                                isPrincipal
                                  ? `${c.name} es tu número principal`
                                  : `Usar ${c.name} para enviar imagen`
                              }
                              title="Usar para enviar la imagen"
                              className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                                isPrincipal
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                  : 'border-white/12 bg-[var(--surface-input)] text-slate-300 hover:text-white'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{isPrincipal ? 'Activo' : 'Usar'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSendWhatsApp(c.phone)}
                              aria-label={`Enviar resumen a ${c.name}`}
                              className="h-9 px-2.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                              <span>Enviar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteContact(c.id)}
                              aria-label={`Eliminar ${c.name}`}
                              className="h-9 w-9 rounded-lg border border-white/12 bg-[var(--surface-input)] text-slate-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'template' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-300">Texto editable del resumen</p>
                <button
                  type="button"
                  onClick={() => {
                    handleTemplateChange(DEFAULT_WA_TEMPLATE);
                    onNotify('Plantilla restaurada');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Restaurar</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {TEMPLATE_TOKENS.map((tok) => (
                  <button
                    key={tok}
                    type="button"
                    onClick={() => handleInsertToken(tok)}
                    className="px-2 py-1 rounded-md border border-white/12 bg-[var(--surface-input)] font-mono text-[11px] text-[var(--accent)] hover:border-[var(--accent-border)] cursor-pointer"
                  >
                    {tok}
                  </button>
                ))}
              </div>

              <textarea
                rows={5}
                value={template}
                onChange={(e) => handleTemplateChange(e.target.value)}
                aria-label="Plantilla de mensaje para WhatsApp"
                className="w-full rounded-xl border border-white/15 bg-[var(--surface-input)] p-3 font-mono text-xs text-white outline-none focus:border-[var(--accent)]"
              />

              <div className="rounded-xl border border-white/10 bg-[var(--surface-input)] p-3.5">
                <p className="text-xs text-slate-400 mb-2">Vista previa</p>
                <pre className="whitespace-pre-wrap font-mono text-xs text-slate-100 leading-relaxed">
                  {summaryText}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
