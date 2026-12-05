import React, { useState, useEffect } from 'react';
import './App.css';
import { supabase } from './supabaseClient';
const e = React.createElement;
const DEFAULT_CATEGORIES = ['General', 'Food', 'Bills', 'Transport', 'Shopping', 'Salary'];
const PALETTE = ['#6b7280', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6', '#16a34a', '#ec4899', '#14b8a6', '#f97316', '#6366f1'];
const CURRENCIES = { JD: 3, KWD: 3, USD: 2, EUR: 2, SAR: 2, AED: 2, GBP: 2 };
const catColor = (name, allCats) => PALETTE[Math.max(0, allCats.indexOf(name)) % PALETTE.length];

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authError, setAuthError] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('General');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isRecurring, setIsRecurring] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterMonth, setFilterMonth] = useState('All');
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('darkMode') === 'true');
  const [currency, setCurrency] = useState(() => localStorage.getItem('currency') || 'JD');
  const [monthlyBudget, setMonthlyBudget] = useState(() => parseFloat(localStorage.getItem('monthlyBudget')) || 0);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [customCats, setCustomCats] = useState(() => { try { return JSON.parse(localStorage.getItem('customCats')) || []; } catch { return []; } });
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [recurringRules, setRecurringRules] = useState(() => { try { return JSON.parse(localStorage.getItem('recurringRules')) || []; } catch { return []; } });
  const allCategories = Array.from(new Set([...DEFAULT_CATEGORIES, ...customCats, ...transactions.map((t) => t.category).filter(Boolean)]));
  const dec = CURRENCIES[currency] || 2;
  const fmt = (n) => Number(n).toFixed(dec) + ' ' + currency;
  const stepVal = dec === 3 ? '0.001' : '0.01';

  useEffect(() => { localStorage.setItem('currency', currency); }, [currency]);
  useEffect(() => { document.body.classList.toggle('dark', darkMode); localStorage.setItem('darkMode', darkMode); }, [darkMode]);
  useEffect(() => { localStorage.setItem('customCats', JSON.stringify(customCats)); }, [customCats]);
  useEffect(() => { localStorage.setItem('recurringRules', JSON.stringify(recurringRules)); }, [recurringRules]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { setSession(session); setAuthLoading(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_ev, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => { if (session) fetchTransactions(); else setTransactions([]); }, [session]);

  const handleAuth = async (ev) => {
    ev.preventDefault(); setAuthError('');
    const { error } = isSignUp ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message); else if (isSignUp) setAuthError('Account created! Sign in now.');
  };
  const handleSignOut = () => supabase.auth.signOut();
  const handleDeleteAccount = async () => {
    if (!window.confirm('Permanently delete your account and all transactions?')) return;
    const { error } = await supabase.rpc('delete_user');
    if (error) alert(error.message); else { await supabase.auth.signOut(); alert('Account deleted.'); }
  };

  const processRecurring = async (existingList, userId) => {
    const curMonth = new Date().toISOString().slice(0, 7);
    let updatedRules = [...recurringRules];
    let changed = false;
    const toInsert = [];
    for (let i = 0; i < updatedRules.length; i++) {
      const r = updatedRules[i];
      if ((r.lastAppliedMonth || '') < curMonth) {
        const day = (r.day || '01').padStart(2, '0');
        const targetDate = curMonth + '-' + day;
        const alreadyExists = existingList.some((t) => t.text === r.text && Number(t.amount) === Number(r.amount) && (t.date || '').startsWith(curMonth));
        if (!alreadyExists) {
          toInsert.push({ text: r.text, amount: Number(r.amount), category: r.category || 'Bills', date: targetDate, user_id: userId });
        }
        updatedRules[i] = { ...r, lastAppliedMonth: curMonth };
        changed = true;
      }
    }
    if (changed) setRecurringRules(updatedRules);
    if (toInsert.length > 0) {
      const { data } = await supabase.from('transactions').insert(toInsert).select();
      if (data) return [...data.map((i) => ({ ...i, amount: Number(i.amount) })), ...existingList];
    }
    return existingList;
  };

  const fetchTransactions = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('transactions').select('*').order('id', { ascending: false });
    if (!error && data) {
      const mapped = data.map((i) => ({ ...i, amount: Number(i.amount) }));
      const synced = session?.user?.id ? await processRecurring(mapped, session.user.id) : mapped;
      setTransactions(synced);
    }
    setLoading(false);
  };
  const months = Array.from(new Set(transactions.map((t) => (t.date ? t.date.slice(0, 7) : null)).filter(Boolean))).sort((a, b) => b.localeCompare(a));
  const filtered = transactions.filter((t) => (filterCategory === 'All' || (t.category || 'General') === filterCategory) && (filterMonth === 'All' || (t.date && t.date.startsWith(filterMonth))) && t.text.toLowerCase().includes(search.toLowerCase()));
  const amounts = filtered.map((t) => t.amount);
  const total = amounts.reduce((a, b) => a + b, 0);
  const income = amounts.filter((i) => i > 0).reduce((a, b) => a + b, 0);
  const expenseNum = amounts.filter((i) => i < 0).reduce((a, b) => a + b, 0) * -1;
  const monthKey = filterMonth !== 'All' ? filterMonth : new Date().toISOString().slice(0, 7);
  const monthExpense = transactions.filter((t) => t.amount < 0 && t.date && t.date.startsWith(monthKey)).reduce((a, t) => a + Math.abs(t.amount), 0);
  const budgetPct = monthlyBudget > 0 ? Math.min(Math.round((monthExpense / monthlyBudget) * 100), 100) : 0;
  const isOver = monthlyBudget > 0 && monthExpense > monthlyBudget;
  const isNear = monthlyBudget > 0 && !isOver && monthExpense >= monthlyBudget * 0.8;
  const saveBudget = (ev) => { ev.preventDefault(); const v = Math.max(0, parseFloat(budgetInput) || 0); setMonthlyBudget(v); localStorage.setItem('monthlyBudget', v.toString()); setIsEditingBudget(false); };
  const breakdown = allCategories.map((cat) => ({ cat, tot: filtered.filter((t) => t.amount < 0 && (t.category || 'General') === cat).reduce((a, t) => a + Math.abs(t.amount), 0) })).filter((i) => i.tot > 0).sort((a, b) => b.tot - a.tot);

  const handleAddCustomCat = () => {
    const clean = newCatName.trim();
    if (!clean) return;
    if (!allCategories.includes(clean)) setCustomCats([...customCats, clean]);
    setCategory(clean);
    setNewCatName('');
    setAddingCat(false);
  };

  const startEdit = (t) => { setEditingId(t.id); setText(t.text); setAmount(t.amount.toString()); setCategory(t.category || 'General'); setDate(t.date || new Date().toISOString().split('T')[0]); setIsRecurring(false); window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); };
  const cancelEdit = () => { setEditingId(null); setText(''); setAmount(''); setCategory('General'); setDate(new Date().toISOString().split('T')[0]); setIsRecurring(false); };

  const handleSubmit = async (ev) => {
    ev.preventDefault(); if (!text.trim() || !amount || !session) return;
    const payload = { text: text.trim(), amount: parseFloat(amount), category, date };
    if (editingId) {
      const { data, error } = await supabase.from('transactions').update(payload).eq('id', editingId).select();
      if (error) alert('Update error: ' + error.message);
      else if (data) { setTransactions(transactions.map((t) => (t.id === editingId ? { ...data[0], amount: Number(data[0].amount) } : t))); cancelEdit(); }
    } else {
      const { data, error } = await supabase.from('transactions').insert([{ ...payload, user_id: session.user.id }]).select();
      if (error) alert('Insert error: ' + error.message);
      else if (data) {
        setTransactions([{ ...data[0], amount: Number(data[0].amount) }, ...transactions]);
        if (isRecurring) {
          const rule = { id: Date.now(), text: payload.text, amount: payload.amount, category: payload.category, day: date.slice(8, 10) || '01', lastAppliedMonth: date.slice(0, 7) };
          setRecurringRules([...recurringRules, rule]);
        }
        setText(''); setAmount(''); setCategory('General'); setIsRecurring(false);
      }
    }
  };

  const delTx = async (id) => { const { error } = await supabase.from('transactions').delete().eq('id', id); if (!error) { setTransactions(transactions.filter((t) => t.id !== id)); if (editingId === id) cancelEdit(); } };
  const delRule = (id) => setRecurringRules(recurringRules.filter((r) => r.id !== id));
  const exportCSV = () => {
    if (!transactions.length) return;
    const rows = transactions.map((t) => `${t.date || ''},"${t.text.replace(/"/g, '""')}",${t.category || 'General'},${t.amount.toFixed(dec)}`);
    const blob = new Blob([['Date,Description,Category,Amount (' + currency + ')', ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url;
    a.download = `expenses_${currency}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (authLoading) return e('div', { className: 'container' }, e('p', { className: 'empty' }, 'Loading...'));
  if (!session) return e('div', { className: 'container' }, e('div', { className: 'auth-card' },
    e('div', { className: 'auth-top' }, e('h2', null, 'Expense Tracker'), e('button', { type: 'button', className: 'theme-btn', onClick: () => setDarkMode(!darkMode) }, darkMode ? 'Light' : 'Dark')),
    e('p', { className: 'auth-sub' }, isSignUp ? 'Create your private account' : 'Sign in to view your expenses'),
    authError && e('p', { className: 'auth-msg' }, authError),
    e('form', { onSubmit: handleAuth },
      e('div', { className: 'form-control' }, e('label', null, 'Email'), e('input', { type: 'email', value: email, onChange: (ev) => setEmail(ev.target.value), required: true })),
      e('div', { className: 'form-control' }, e('label', null, 'Password'), e('input', { type: 'password', value: password, onChange: (ev) => setPassword(ev.target.value), minLength: 6, required: true })),
      e('button', { className: 'btn', type: 'submit' }, isSignUp ? 'Create Account' : 'Sign In')),
    e('button', { type: 'button', className: 'toggle-auth-btn', onClick: () => { setIsSignUp(!isSignUp); setAuthError(''); } }, isSignUp ? 'Already have an account? Sign In' : 'Need an account? Sign Up')));
  return e('div', { className: 'container' },
    e('div', { className: 'top-bar' }, e('h2', null, currency + ' Tracker'), e('div', { className: 'top-actions' },
      e('select', { className: 'theme-btn', value: currency, onChange: (ev) => setCurrency(ev.target.value) }, Object.keys(CURRENCIES).map((c) => e('option', { key: c, value: c }, c))),
      e('button', { type: 'button', className: 'theme-btn', onClick: () => setDarkMode(!darkMode) }, darkMode ? 'Light' : 'Dark'),
      e('button', { type: 'button', className: 'export-btn', onClick: exportCSV, disabled: !transactions.length }, 'CSV'),
      e('button', { type: 'button', className: 'logout-btn', onClick: handleSignOut }, 'Out'))),
    e('div', { className: 'balance-card' }, e('h4', null, 'Your Balance'), e('h1', null, fmt(total))),
    e('div', { className: 'summary-box' }, e('div', null, e('h4', null, 'Income'), e('p', { className: 'money plus' }, '+' + fmt(income))), e('div', null, e('h4', null, 'Expense'), e('p', { className: 'money minus' }, '-' + fmt(expenseNum)))),
    e('div', { className: 'budget-card ' + (isOver ? 'over' : isNear ? 'near' : '') },
      e('div', { className: 'budget-header' }, e('h4', null, 'Monthly Budget (' + monthKey + ')'), e('button', { type: 'button', className: 'edit-budget-btn', onClick: () => { setBudgetInput(monthlyBudget > 0 ? monthlyBudget.toString() : ''); setIsEditingBudget(!isEditingBudget); } }, isEditingBudget ? 'Cancel' : monthlyBudget > 0 ? 'Edit Limit' : '+ Set Limit')),
      isEditingBudget ? e('form', { onSubmit: saveBudget, className: 'budget-form' }, e('input', { type: 'number', step: stepVal, placeholder: 'Limit in ' + currency, value: budgetInput, onChange: (ev) => setBudgetInput(ev.target.value), autoFocus: true }), e('button', { type: 'submit', className: 'save-budget-btn' }, 'Save'))
      : monthlyBudget > 0 ? e('div', null, e('div', { className: 'breakdown-label' }, e('span', null, 'Spent: ' + fmt(monthExpense)), e('span', null, 'Limit: ' + fmt(monthlyBudget))), e('div', { className: 'progress-bg' }, e('div', { className: 'progress-fill', style: { width: budgetPct + '%', backgroundColor: isOver ? '#dc2626' : isNear ? '#f59e0b' : '#16a34a' } })), isOver && e('p', { className: 'budget-alert danger' }, 'Over budget by ' + fmt(monthExpense - monthlyBudget) + '!'), isNear && e('p', { className: 'budget-alert warning' }, 'Warning: Used ' + Math.round((monthExpense / monthlyBudget) * 100) + '% of budget.'))
      : e('p', { className: 'budget-empty' }, 'No monthly spending limit set.')),
    recurringRules.length > 0 && e('div', { className: 'breakdown-card' },
      e('h4', null, 'Recurring Monthly (' + recurringRules.length + ')'),
      recurringRules.map((r) => e('div', { key: r.id, className: 'breakdown-label', style: { alignItems: 'center', marginBottom: '0.45rem' } },
        e('span', null, r.text + ' (Day ' + r.day + ' • ' + (r.amount < 0 ? '-' : '+') + fmt(Math.abs(r.amount)) + ')'),
        e('button', { type: 'button', className: 'delete-btn', onClick: () => delRule(r.id) }, 'Stop')
      ))
    ),
    breakdown.length > 0 && e('div', { className: 'breakdown-card' }, e('h4', null, 'Spending by Category'), breakdown.map(({ cat, tot }) => { const pct = expenseNum > 0 ? Math.round((tot / expenseNum) * 100) : 0; return e('div', { key: cat, className: 'breakdown-row' }, e('div', { className: 'breakdown-label' }, e('span', null, cat), e('span', null, fmt(tot) + ' (' + pct + '%)')), e('div', { className: 'progress-bg' }, e('div', { className: 'progress-fill', style: { width: pct + '%', backgroundColor: catColor(cat, allCategories) } }))); })),
    e('div', { className: 'filters-box' }, e('input', { type: 'text', className: 'search-input', placeholder: 'Search transactions...', value: search, onChange: (ev) => setSearch(ev.target.value) }), e('div', { className: 'filter-row' }, e('select', { value: filterCategory, onChange: (ev) => setFilterCategory(ev.target.value) }, e('option', { value: 'All' }, 'All Categories'), allCategories.map((c) => e('option', { key: c, value: c }, c))), e('select', { value: filterMonth, onChange: (ev) => setFilterMonth(ev.target.value) }, e('option', { value: 'All' }, 'All Months'), months.map((m) => e('option', { key: m, value: m }, m))))),
    e('h3', null, 'History (' + filtered.length + ')'),
    e('div', { className: 'list' }, loading && e('p', { className: 'empty' }, 'Syncing...'), !loading && !filtered.length && e('p', { className: 'empty' }, 'No matching transactions.'), filtered.map((t) => { const cat = t.category || 'General'; return e('div', { key: t.id, className: 'tx-item ' + (t.amount < 0 ? 'minus' : 'plus') + (editingId === t.id ? ' editing-item' : '') }, e('div', { className: 'item-info' }, e('span', { className: 'item-title' }, t.text), e('div', { className: 'item-meta' }, e('span', { className: 'badge', style: { backgroundColor: catColor(cat, allCategories), color: '#fff' } }, cat), t.date && e('span', { className: 'item-date' }, t.date))), e('div', { className: 'item-right' }, e('span', { className: 'item-amount' }, (t.amount < 0 ? '-' : '+') + fmt(Math.abs(t.amount))), e('button', { type: 'button', className: 'edit-btn', onClick: () => startEdit(t) }, 'Edit'), e('button', { type: 'button', className: 'delete-btn', onClick: () => delTx(t.id) }, 'x'))); })),
    e('div', { className: 'form-header' }, e('h3', null, editingId ? 'Edit Transaction' : 'Add New Transaction'), editingId && e('button', { type: 'button', className: 'cancel-edit-btn', onClick: cancelEdit }, 'Cancel Edit')),
    e('form', { onSubmit: handleSubmit },
      e('div', { className: 'form-control' }, e('label', null, 'Description'), e('input', { type: 'text', value: text, onChange: (ev) => setText(ev.target.value), placeholder: 'e.g., Rent, Groceries, Salary...', required: true })),
      e('div', { className: 'form-row' },
        e('div', { className: 'form-control' },
          e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
            e('label', null, 'Category'),
            e('button', { type: 'button', className: 'edit-budget-btn', style: { marginBottom: '0.35rem' }, onClick: () => setAddingCat(!addingCat) }, addingCat ? 'Cancel' : '+ Category')
          ),
          addingCat
            ? e('div', { className: 'budget-form' },
                e('input', { type: 'text', placeholder: 'New category...', value: newCatName, onChange: (ev) => setNewCatName(ev.target.value), autoFocus: true }),
                e('button', { type: 'button', className: 'save-budget-btn', onClick: handleAddCustomCat }, 'Add')
              )
            : e('select', { value: category, onChange: (ev) => setCategory(ev.target.value) }, allCategories.map((c) => e('option', { key: c, value: c }, c)))
        ),
        e('div', { className: 'form-control' }, e('label', null, 'Date'), e('input', { type: 'date', value: date, onChange: (ev) => setDate(ev.target.value), required: true }))
      ),
      e('div', { className: 'form-control' }, e('label', null, 'Amount in ' + currency + ' (negative = expense, positive = income)'), e('input', { type: 'number', step: stepVal, value: amount, onChange: (ev) => setAmount(ev.target.value), placeholder: dec === 3 ? 'e.g., -15.500 or 800' : 'e.g., -15.50 or 800', required: true })),
      !editingId && e('div', { className: 'form-control', style: { display: 'flex', alignItems: 'center', gap: '0.5rem' } },
        e('input', { type: 'checkbox', id: 'recChk', checked: isRecurring, onChange: (ev) => setIsRecurring(ev.target.checked), style: { width: 'auto' } }),
        e('label', { htmlFor: 'recChk', style: { margin: 0, cursor: 'pointer' } }, 'Repeat monthly (auto-add every month)')
      ),
      e('button', { className: 'btn ' + (editingId ? 'btn-update' : ''), type: 'submit' }, editingId ? 'Update Transaction' : 'Add Transaction')
    ),
    e('div', { className: 'footer-links' }, e('button', { type: 'button', className: 'delete-account-btn', onClick: handleDeleteAccount }, 'Delete Account')));
}