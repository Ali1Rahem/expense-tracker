import { useState, useEffect } from 'react';
import './App.css';
import { supabase } from './supabaseClient';

const CATEGORIES = ['General', 'Food', 'Bills', 'Transport', 'Shopping', 'Salary'];
const CATEGORY_COLORS = {
  General: '#6b7280',
  Food: '#f59e0b',
  Bills: '#ef4444',
  Transport: '#3b82f6',
  Shopping: '#8b5cf6',
  Salary: '#16a34a',
};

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
  const [editingId, setEditingId] = useState(null);

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterMonth, setFilterMonth] = useState('All');

  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('darkMode') === 'true');
  const [monthlyBudget, setMonthlyBudget] = useState(() => parseFloat(localStorage.getItem('monthlyBudget')) || 0);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  useEffect(() => {
    document.body.classList.toggle('dark', darkMode);
    localStorage.setItem('darkMode', darkMode);
  }, [darkMode]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) fetchTransactions();
    else setTransactions([]);
  }, [session]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    const { error } = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
    else if (isSignUp) setAuthError('Account created! Sign in now or check your email.');
  };

  const handleSignOut = () => supabase.auth.signOut();

  const handleDeleteAccount = async () => {
    if (!window.confirm('Permanently delete your account and all data?')) return;
    const { error } = await supabase.rpc('delete_user');
    if (error) alert(error.message);
    else {
      await supabase.auth.signOut();
      alert('Account deleted.');
    }
  };

  const fetchTransactions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .order('id', { ascending: false });
    if (!error && data) {
      setTransactions(data.map((i) => ({ ...i, amount: Number(i.amount) })));
    }
    setLoading(false);
  };

  const availableMonths = Array.from(
    new Set(transactions.map((t) => t.date?.slice(0, 7)).filter(Boolean))
  ).sort((a, b) => b.localeCompare(a));

  const filteredTransactions = transactions.filter(
    (t) =>
      (filterCategory === 'All' || (t.category || 'General') === filterCategory) &&
      (filterMonth === 'All' || t.date?.startsWith(filterMonth)) &&
      t.text.toLowerCase().includes(search.toLowerCase())
  );

  const amounts = filteredTransactions.map((t) => t.amount);
  const total = amounts.reduce((a, b) => a + b, 0).toFixed(3);
  const income = amounts.filter((i) => i > 0).reduce((a, b) => a + b, 0).toFixed(3);
  const expenseNum = amounts.filter((i) => i < 0).reduce((a, b) => a + b, 0) * -1;
  const expense = expenseNum.toFixed(3);

  const currentMonthKey = filterMonth !== 'All' ? filterMonth : new Date().toISOString().slice(0, 7);
  const currentMonthExpense = transactions
    .filter((t) => t.amount < 0 && t.date?.startsWith(currentMonthKey))
    .reduce((a, t) => a + Math.abs(t.amount), 0);

  const budgetPct = monthlyBudget > 0 ? Math.min(Math.round((currentMonthExpense / monthlyBudget) * 100), 100) : 0;
  const isOverBudget = monthlyBudget > 0 && currentMonthExpense > monthlyBudget;
  const isNearBudget = monthlyBudget > 0 && !isOverBudget && currentMonthExpense >= monthlyBudget * 0.8;

  const saveBudget = (e) => {
    e.preventDefault();
    const val = Math.max(0, parseFloat(budgetInput) || 0);
    setMonthlyBudget(val);
    localStorage.setItem('monthlyBudget', val.toString());
    setIsEditingBudget(false);
  };

  const categoryBreakdown = CATEGORIES.map((cat) => ({
    category: cat,
    total: filteredTransactions
      .filter((t) => t.amount < 0 && (t.category || 'General') === cat)
      .reduce((a, t) => a + Math.abs(t.amount), 0),
  }))
    .filter((i) => i.total > 0)
    .sort((a, b) => b.total - a.total);

  const startEdit = (t) => {
    setEditingId(t.id);
    setText(t.text);
    setAmount(t.amount.toString());
    setCategory(t.category || 'General');
    setDate(t.date || new Date().toISOString().split('T')[0]);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setText('');
    setAmount('');
    setCategory('General');
    setDate(new Date().toISOString().split('T')[0]);
  };

  const handleSubmitTransaction = async (e) => {
    e.preventDefault();
    if (!text.trim() || !amount || !session) return;
    const payload = { text: text.trim(), amount: parseFloat(amount), category, date };

    if (editingId) {
      const { data, error } = await supabase
        .from('transactions')
        .update(payload)
        .eq('id', editingId)
        .select();
      if (!error && data) {
        setTransactions(
          transactions.map((t) =>
            t.id === editingId ? { ...data[0], amount: Number(data[0].amount) } : t
          )
        );
        cancelEdit();
      }
    } else {
      const { data, error } = await supabase
        .from('transactions')
        .insert([{ ...payload, user_id: session.user.id }])
        .select();
      if (!error && data) {
        setTransactions([{ ...data[0], amount: Number(data[0].amount) }, ...transactions]);
        setText('');
        setAmount('');
        setCategory('General');
      }
    }
  };

  const deleteTransaction = async (id) => {
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) {
      setTransactions(transactions.filter((t) => t.id !== id));
      if (editingId === id) cancelEdit();
    }
  };

  const exportToCSV = () => {
    if (!transactions.length) return;
    const rows = transactions.map(
      (t) => `${t.date || ''},"${t.text.replace(/"/g, '""')}",${t.category || 'General'},${t.amount.toFixed(3)}`
    );
    const link = document.createElement('a');
    link.href = encodeURI('data:text/csv;charset=utf-8,' + ['Date,Description,Category,Amount (JD)', ...rows].join('\n'));
    link.download = `expenses_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (authLoading) return <div className="container"><p className="empty">Loading...</p></div>;

  if (!session) {
    return (
      <div className="container">
        <div className="auth-card">
          <div className="auth-top">
            <h2>JD Tracker</h2>
            <button type="button" className="theme-btn" onClick={() => setDarkMode(!darkMode)}>
              {darkMode ? 'Light' : 'Dark'}
            </button>
          </div>
          <p className="auth-sub">{isSignUp ? 'Create your private account' : 'Sign in to view your JD expenses'}</p>
          {authError && <p className="auth-msg">{authError}</p>}
          <form onSubmit={handleAuth}>
            <div className="form-control">
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="form-control">
              <label>Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
            </div>
            <button className="btn" type="submit">{isSignUp ? 'Create Account' : 'Sign In'}</button>
          </form>
          <button
            type="button"
            className="toggle-auth-btn"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setAuthError('');
            }}
          >
            {isSignUp ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="top-bar">
        <h2>JD Tracker</h2>
        <div className="top-actions">
          <button type="button" className="theme-btn" onClick={() => setDarkMode(!darkMode)}>
            {darkMode ? 'Light' : 'Dark'}
          </button>
          <button type="button" className="export-btn" onClick={exportToCSV} disabled={!transactions.length}>
            CSV
          </button>
          <button type="button" className="logout-btn" onClick={handleSignOut}>
            Out
          </button>
        </div>
      </div>

      <div className="balance-card">
        <h4>Your Balance</h4>
        <h1>{total} JD</h1>
      </div>

      <div className="summary-box">
        <div>
          <h4>Income</h4>
          <p className="money plus">+{income} JD</p>
        </div>
        <div>
          <h4>Expense</h4>
          <p className="money minus">-{expense} JD</p>
        </div>
      </div>

