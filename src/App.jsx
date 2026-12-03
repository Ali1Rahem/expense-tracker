import { useState, useEffect } from 'react';
import './App.css';

const CATEGORIES = ['General', 'Food & Dining', 'Bills & Utilities', 'Transport', 'Shopping', 'Salary', 'Other'];

const CATEGORY_COLORS = {
  'General': '#64748b',
  'Food & Dining': '#f97316',
  'Bills & Utilities': '#3b82f6',
  'Transport': '#14b8a6',
  'Shopping': '#a855f7',
  'Salary': '#22c55e',
  'Other': '#ec4899',
};

const getToday = () => new Date().toISOString().split('T')[0];

export default function App() {
  const [transactions, setTransactions] = useState(() => {
    const saved = localStorage.getItem('transactions');
    return saved ? JSON.parse(saved) : [];
  });
  const [text, setText] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('General');
  const [date, setDate] = useState(getToday());
  const [filterCategory, setFilterCategory] = useState('All');

  useEffect(() => {
    localStorage.setItem('transactions', JSON.stringify(transactions));
  }, [transactions]);

  const filteredTransactions =
    filterCategory === 'All'
      ? transactions
      : transactions.filter((t) => (t.category || 'General') === filterCategory);

  const amounts = filteredTransactions.map((t) => t.amount);
  const total = amounts.reduce((acc, item) => acc + item, 0).toFixed(3);
  const incomeNum = amounts.filter((item) => item > 0).reduce((acc, item) => acc + item, 0);
  const expenseNum = amounts.filter((item) => item < 0).reduce((acc, item) => acc + item, 0) * -1;
  const income = incomeNum.toFixed(3);
  const expense = expenseNum.toFixed(3);

  // Calculate expense breakdown by category for the donut chart
  const expenseTransactions = transactions.filter((t) => t.amount < 0);
  const totalAllExpenses = expenseTransactions.reduce((acc, t) => acc + Math.abs(t.amount), 0);

  const categoryBreakdown = CATEGORIES.map((cat) => {
    const sum = expenseTransactions
      .filter((t) => (t.category || 'General') === cat)
      .reduce((acc, t) => acc + Math.abs(t.amount), 0);
    return {
      category: cat,
      amount: sum,
      percentage: totalAllExpenses > 0 ? (sum / totalAllExpenses) * 100 : 0,
      color: CATEGORY_COLORS[cat] || '#64748b',
    };
  })
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  // SVG Donut ring geometry
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const addTransaction = (e) => {
    e.preventDefault();
    if (!text.trim() || !amount) return;

    const newTransaction = {
      id: Date.now(),
      text: text.trim(),
      amount: parseFloat(amount),
      category,
      date: date || getToday(),
    };

    setTransactions([newTransaction, ...transactions]);
    setText('');
    setAmount('');
    setCategory('General');
    setDate(getToday());
  };

  const deleteTransaction = (id) => {
    setTransactions(transactions.filter((t) => t.id !== id));
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const totalFlow = incomeNum + expenseNum;
  const incomeRatio = totalFlow > 0 ? (incomeNum / totalFlow) * 100 : 50;

  return (
    <div className="container">
      <h2>Expense Tracker</h2>

      <div className="balance-card">
        <h4>{filterCategory === 'All' ? 'Your Balance' : `${filterCategory} Balance`}</h4>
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

      {/* Income vs Expense Ratio Bar */}
      {totalFlow > 0 && (
        <div className="chart-card">
          <div className="ratio-labels">
            <span>Income ({incomeRatio.toFixed(0)}%)</span>
            <span>Expense ({(100 - incomeRatio).toFixed(0)}%)</span>
          </div>
          <div className="ratio-bar">
            <div className="ratio-fill-plus" style={{ width: `${incomeRatio}%` }} />
            <div className="ratio-fill-minus" style={{ width: `${100 - incomeRatio}%` }} />
          </div>
        </div>
      )}

      {/* Expense Breakdown Donut Chart */}
      {categoryBreakdown.length > 0 && (
        <div className="chart-card">
          <h3>Spending by Category</h3>
          <div className="donut-wrapper">
            <svg width="130" height="130" viewBox="0 0 130 130">
              {categoryBreakdown.map((item) => {
                const strokeDasharray = `${(item.percentage / 100) * circumference} ${circumference}`;
                const strokeDashoffset = -((cumulativePercent / 100) * circumference);
                cumulativePercent += item.percentage;

                return (
                  <circle
                    key={item.category}
                    cx="65"
                    cy="65"
                    r={radius}
                    fill="transparent"
                    stroke={item.color}
                    strokeWidth="18"
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    transform="rotate(-90 65 65)"
                  />
                );
              })}
              <text x="65" y="62" textAnchor="middle" className="donut-label-top">
                Total Spent
              </text>
              <text x="65" y="78" textAnchor="middle" className="donut-label-val">
                {totalAllExpenses.toFixed(2)}
              </text>
            </svg>

            <div className="legend">
              {categoryBreakdown.map((item) => (
                <div key={item.category} className="legend-item">
                  <span className="legend-dot" style={{ backgroundColor: item.color }} />
                  <span className="legend-name">{item.category}</span>
                  <span className="legend-amount">
                    {item.amount.toFixed(3)} JD ({item.percentage.toFixed(0)}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="history-header">
        <h3>History</h3>
        <select
          className="filter-select"
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <ul className="list">
        {filteredTransactions.length === 0 && <p className="empty">No transactions found.</p>}
        {filteredTransactions.map((t) => (
          <li key={t.id} className={t.amount < 0 ? 'minus' : 'plus'}>
            <div className="item-info">
              <span className="item-text">{t.text}</span>
              <div className="item-meta">
                <span
                  className="badge"
                  style={{
                    backgroundColor: `${CATEGORY_COLORS[t.category || 'General']}20`,
                    color: CATEGORY_COLORS[t.category || 'General'],
                    fontWeight: 600,
                  }}
                >
                  {t.category || 'General'}
                </span>
                {t.date && <span className="item-date">{formatDate(t.date)}</span>}
              </div>
            </div>
            <div className="item-right">
              <span>
                {t.amount < 0 ? '-' : '+'}
                {Math.abs(t.amount).toFixed(3)} JD
              </span>
              <button className="delete-btn" onClick={() => deleteTransaction(t.id)}>
                x
              </button>
            </div>
          </li>
        ))}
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
