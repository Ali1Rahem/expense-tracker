import { useState, useEffect } from 'react';
import './App.css';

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
  const [transactions, setTransactions] = useState(() => {
    const saved = localStorage.getItem('transactions');
    return saved ? JSON.parse(saved) : [];
  });

  const [text, setText] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('General');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterMonth, setFilterMonth] = useState('All');

  useEffect(() => {
    localStorage.setItem('transactions', JSON.stringify(transactions));
  }, [transactions]);

  // Unique YYYY-MM list from existing transactions
  const availableMonths = Array.from(
    new Set(
      transactions
        .map((t) => (t.date ? t.date.slice(0, 7) : null))
        .filter(Boolean)
    )
  ).sort((a, b) => b.localeCompare(a));

  const filteredTransactions = transactions.filter((t) => {
    const matchesCategory =
      filterCategory === 'All' || (t.category || 'General') === filterCategory;
    const matchesMonth =
      filterMonth === 'All' || (t.date && t.date.startsWith(filterMonth));
    const matchesSearch = t.text.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesMonth && matchesSearch;
  });

  const amounts = filteredTransactions.map((t) => t.amount);
  const total = amounts.reduce((acc, item) => acc + item, 0).toFixed(3);
  const income = amounts
    .filter((item) => item > 0)
    .reduce((acc, item) => acc + item, 0)
    .toFixed(3);
  const expenseNum =
    amounts.filter((item) => item < 0).reduce((acc, item) => acc + item, 0) * -1;
  const expense = expenseNum.toFixed(3);

  // Category spending breakdown (expenses only)
  const categoryBreakdown = CATEGORIES.map((cat) => {
    const catTotal = filteredTransactions
      .filter((t) => t.amount < 0 && (t.category || 'General') === cat)
      .reduce((acc, t) => acc + Math.abs(t.amount), 0);
    return { category: cat, total: catTotal };
  })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);

  const addTransaction = (e) => {
    e.preventDefault();
    if (!text.trim() || !amount) return;

    const newTransaction = {
      id: Date.now(),
      text: text.trim(),
      amount: parseFloat(amount),
      category,
      date,
    };

    setTransactions([newTransaction, ...transactions]);
    setText('');
    setAmount('');
    setCategory('General');
  };

  const deleteTransaction = (id) => {
    setTransactions(transactions.filter((t) => t.id !== id));
  };

  const exportToCSV = () => {
    if (transactions.length === 0) return;
    const headers = ['Date,Description,Category,Amount (JD)'];
    const rows = transactions.map(
      (t) =>
        `${t.date || ''},"${t.text.replace(/"/g, '""')}",${t.category || 'General'},${t.amount.toFixed(3)}`
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `expenses_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="container">
      <div className="top-bar">
        <h2>Expense Tracker</h2>
        <button className="export-btn" onClick={exportToCSV} disabled={transactions.length === 0}>
          Export CSV
        </button>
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

      {categoryBreakdown.length > 0 && (
        <div className="breakdown-card">
          <h4>Spending by Category</h4>
          {categoryBreakdown.map(({ category: cat, total: catTotal }) => {
            const pct = expenseNum > 0 ? Math.round((catTotal / expenseNum) * 100) : 0;
            return (
              <div key={cat} className="breakdown-row">
                <div className="breakdown-label">
                  <span>{cat}</span>
                  <span>
                    {catTotal.toFixed(3)} JD ({pct}%)
                  </span>
                </div>
                <div className="progress-bg">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: CATEGORY_COLORS[cat] || '#2563eb',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="filters-box">
        <input
          type="text"
          className="search-input"
          placeholder="Search transactions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="filter-row">
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}>
            <option value="All">All Months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      <h3>History ({filteredTransactions.length})</h3>
      <ul className="list">
        {filteredTransactions.length === 0 && (
          <p className="empty">No matching transactions.</p>
        )}
        {filteredTransactions.map((t) => {
          const cat = t.category || 'General';
          return (
            <li key={t.id} className={t.amount < 0 ? 'minus' : 'plus'}>
              <div className="item-info">
                <span className="item-title">{t.text}</span>
                <div className="item-meta">
                  <span
                    className="badge"
                    style={{ backgroundColor: CATEGORY_COLORS[cat] || '#6b7280', color: '#fff' }}
                  >
                    {cat}
                  </span>
                  {t.date && <span className="item-date">{t.date}</span>}
                </div>
              </div>
              <div className="item-right">
                <span className="item-amount">
                  {t.amount < 0 ? '-' : '+'}
                  {Math.abs(t.amount).toFixed(3)} JD
                </span>
                <button className="delete-btn" onClick={() => deleteTransaction(t.id)}>
                  x
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <h3>Add New Transaction</h3>
      <form onSubmit={addTransaction}>
        <div className="form-control">
          <label>Description</label>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g., Groceries, Salary..."
            required
          />
        </div>
        <div className="form-row">
          <div className="form-control">
            <label>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="form-control">
            <label>Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="form-control">
          <label>
            Amount <small>(negative = expense, positive = income)</small>
          </label>
          <input
            type="number"
            step="0.001"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g., -15.500 or 800"
            required
          />
        </div>
        <button className="btn" type="submit">Add Transaction</button>
      </form>
    </div>
  );
}
