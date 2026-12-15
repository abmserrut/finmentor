import test from 'node:test';
import assert from 'node:assert/strict';
import {PERSONA_PRESETS} from './personasData';
import {buildBudgetNotifications as build, resolveNotificationSettings as prefs} from './notificationService';

test('notificationService alerts and preference filters', () => {
  const s = structuredClone(PERSONA_PRESETS[0].state);
  const p = s.transactions[0]?.date.slice(0, 7) ?? '2026-01';
  s.envelopes = [{category: 'essentials_grocery', monthlyLimit: 50}];
  s.transactions.unshift({id: 't1', date: `${p}-10`, description: 'M', amount: 60, type: 'expense', category: 'essentials_grocery', wallet: 'personal'});
  const all = build(s, 'es');
  assert.ok(all.some((n) => n.id === 'env_essentials_grocery_exceeded_100' && n.severity === 'critical'));
  assert.ok(all.some((n) => n.id.startsWith('risk_apr_')));
  s.profile.notificationSettings = {...prefs(s.profile), budgetLimitsEnabled: false, riskySpendEnabled: false};
  const tips = build(s, 'en');
  assert.ok(tips.length >= 1 && tips.every((n) => n.category === 'budget_tip'));
});
