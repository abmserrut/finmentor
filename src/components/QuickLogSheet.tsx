import React, {useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import type {
  CurrencyCode,
  DebtAccount,
  LanguageCode,
  ProfileMode,
  Transaction,
  TransactionCategory,
  WalletType,
} from '../types/finance';
import {CATEGORY_LABELS, formatCurrency} from '../services/i18nService';
import {toLocalIsoDate} from '../services/dateService';
import {useDialog} from '../hooks/useDialog';
import {
  getQuickLogPresetAmounts,
  type QuickLogPresetId,
} from '../services/financeService';

interface QuickLogSheetProps {
  isOpen: boolean;
  lang: LanguageCode;
  currency: CurrencyCode;
  profileMode: ProfileMode;
  debts?: DebtAccount[];
  onClose: () => void;
  onSave: (tx: Transaction) => void;
}

const QUICK_PRESETS: {
  labelEs: string;
  labelEn: string;
  id: QuickLogPresetId;
  category: TransactionCategory;
}[] = [
  {id: 'transit', labelEs: 'Metro / Bus', labelEn: 'Transit pass', category: 'commute_essential'},
  {id: 'coffee', labelEs: 'Café / Merienda', labelEn: 'Coffee / Snack', category: 'micro_leak'},
  {id: 'groceries', labelEs: 'Supermercado', labelEn: 'Groceries', category: 'essentials_grocery'},
  {id: 'utilities', labelEs: 'Luz / Internet', labelEn: 'Power / Internet', category: 'housing_utilities'},
  {id: 'fuel', labelEs: 'Gasolina finde', labelEn: 'Weekend fuel', category: 'commute_essential'},
  {id: 'fun', labelEs: 'Ocio / Salida', labelEn: 'Fun fund', category: 'fun_fund'},
];

export const QuickLogSheet: React.FC<QuickLogSheetProps> = ({
  isOpen,
  lang,
  currency,
  profileMode,
  debts = [],
  onClose,
  onSave,
}) => {
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [incomeKind, setIncomeKind] = useState<'extra' | 'salary'>('extra');
  const [category, setCategory] = useState<TransactionCategory>('essentials_grocery');
  const [wallet, setWallet] = useState<WalletType>('personal');
  const [debtId, setDebtId] = useState('');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog({dialogRef, isOpen, onClose});

  if (!isOpen) return null;

  const presetAmounts = getQuickLogPresetAmounts(currency);

  const handlePresetTap = (p: (typeof QUICK_PRESETS)[number]) => {
    setTxType('expense');
    setCategory(p.category);
    setDescription(lang === 'es' ? p.labelEs : p.labelEn);
    setAmountStr(String(presetAmounts[p.id]));
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number.parseFloat(amountStr);
    if (!description.trim()) {
      setError(lang === 'es' ? 'Escribe una descripción breve.' : 'Please enter a short description.');
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError(lang === 'es' ? 'Ingresa un monto mayor a 0.' : 'Enter an amount greater than 0.');
      return;
    }

    onSave({
      id: `tx_${Date.now()}`,
      date: toLocalIsoDate(),
      description: description.trim(),
      amount: Math.round(numeric * 100) / 100,
      type: txType,
      ...(txType === 'income' ? {incomeKind, isRecurring: false} : {}),
      category: txType === 'income' ? 'savings' : category,
      wallet: profileMode === 'freelancer' ? wallet : 'personal',
      ...(txType === 'expense' && category === 'debt_payment' && debtId ? {debtId} : {}),
    });

    setDescription('');
    setAmountStr('');
    setDebtId('');
    setIncomeKind('extra');
    setError('');
    onClose();
  };

  const categories = Object.keys(CATEGORY_LABELS) as TransactionCategory[];

  return createPortal((
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-log-title"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 pb-safe shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-4">
          <h2 id="quick-log-title" className="font-display text-lg font-semibold">
            {lang === 'es' ? 'Registro rápido en 2 toques' : '2-Tap Quick Log'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'es' ? 'Cerrar registro' : 'Close quick log'}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1-Tap Quick Presets */}
        <div className="mt-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {lang === 'es' ? 'Atajos frecuentes' : 'Frequent presets'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.labelEn}
                type="button"
                onClick={() => handlePresetTap(p)}
                className="inline-flex min-h-[36px] max-w-full min-w-0 flex-wrap items-center gap-x-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-left text-[11px] font-medium leading-tight text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
              >
                <span className="break-words">{lang === 'es' ? p.labelEs : p.labelEn}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(presetAmounts[p.id], currency)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => setTxType('expense')}
              className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                txType === 'expense'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'es' ? 'Gasto' : 'Expense'}
            </button>
            <button
              type="button"
              onClick={() => setTxType('income')}
              className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                txType === 'income'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'es' ? 'Ingreso' : 'Income'}
            </button>
          </div>

          {txType === 'income' && (
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
              <button
                type="button"
                aria-pressed={incomeKind === 'extra'}
                onClick={() => setIncomeKind('extra')}
                className={`min-h-[38px] rounded-md px-2 text-xs font-semibold transition-colors ${
                  incomeKind === 'extra'
                    ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {lang === 'es' ? 'Ingreso extra' : 'Extra income'}
              </button>
              <button
                type="button"
                aria-pressed={incomeKind === 'salary'}
                onClick={() => setIncomeKind('salary')}
                className={`min-h-[38px] rounded-md px-2 text-xs font-semibold transition-colors ${
                  incomeKind === 'salary'
                    ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {lang === 'es' ? 'Salario base' : 'Base salary'}
              </button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ql-desc" className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Descripción' : 'Description'}
              </label>
              <input
                id="ql-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={lang === 'es' ? 'Ej. Metro, Alquiler, Súper...' : 'e.g. Transit, Rent, Groceries'}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
              />
            </div>

            <div>
              <label htmlFor="ql-amount" className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? `Monto (${currency})` : `Amount (${currency})`}
              </label>
              <input
                id="ql-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
              />
            </div>
          </div>

          {txType === 'expense' && (
            <div>
              <label htmlFor="ql-cat" className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Categoría' : 'Category'}
              </label>
              <select
                id="ql-cat"
                value={category}
                onChange={(e) => {
                  const nextCategory = e.target.value as TransactionCategory;
                  setCategory(nextCategory);
                  if (nextCategory !== 'debt_payment') setDebtId('');
                }}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c][lang]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {txType === 'expense' && category === 'debt_payment' && debts.length > 0 && (
            <div>
              <label htmlFor="ql-debt" className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Vincular deuda (opcional)' : 'Link a debt (optional)'}
              </label>
              <select
                id="ql-debt"
                value={debtId}
                onChange={(e) => setDebtId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                <option value="">{lang === 'es' ? 'Sin vincular' : 'Not linked'}</option>
                {debts.map((debt) => (
                  <option key={debt.id} value={debt.id}>
                    {debt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {profileMode === 'freelancer' && (
            <div>
              <label htmlFor="ql-wallet" className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Billetera' : 'Wallet'}
              </label>
              <select
                id="ql-wallet"
                value={wallet}
                onChange={(e) => setWallet(e.target.value as WalletType)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
              >
                <option value="personal">{lang === 'es' ? 'Personal' : 'Personal Wallet'}</option>
                <option value="business">{lang === 'es' ? 'Negocio / Trabajo' : 'Business / Gig Wallet'}</option>
              </select>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-[var(--accent-terracotta)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="fm-btn-gradient min-h-[44px] w-full rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            {lang === 'es' ? 'Guardar en este equipo' : 'Save on this device'}
          </button>
        </form>
      </div>
    </div>
  ), document.body);
};
