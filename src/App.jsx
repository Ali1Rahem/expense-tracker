import { useState, useEffect } from 'react';
import './App.css';

export default function App() {
  const [transactions, setTransactions] = useState(() => {
    const saved = localStorage.getItem('transactions');
    return saved ? JSON.parse(saved) : [];
  });
  const [text, setText] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    localStorage.setItem('transactions', JSON.stringify(transactions));
  }, [transactions]);

  const filteredTransactions =
    filter === 'All'
      ? transactions
      : transactions.filter((t) => t.category === filter);

  const amounts = transactions.map((t) => t.amount);
  const total = amounts.reduce((acc, item) => acc + item, 0).toFixed(3);
  const income = amounts
    .filter((item) => item > 0)
    .reduce((acc, item) => acc + item, 0)
    .toFixed(3);
  const expense = (
    amounts.filter((item) => item < 0).reduce((acc, item) => acc + item, 0) * -1
  ).toFixed(3);

  const addTransaction = (e) => {
    e.preventDefault();
    if (!text.trim() || !amount) return;

    const newTransaction = {
      id: Date.now(),
      text: text.trim(),
      amount: parseFloat(amount),
      category,
      date: new Date().toLocaleDateString('en-GB'),
    };

    setTransactions([newTransaction, ...transactions]);
    setText('');
    setAmount('');
  };

  const deleteTransaction = (id) => {
    setTransactions(transactions.filter((t) => t.id !== id));
  };

  const exportToCSV = () => {
    const headers = ['Date,Description,Category,Amount (JD)'];
    const rows = transactions.map(
      (t) => `${t.date},"${t.text}",${t.category || 'General'},${t.amount.toFixed(3)}`
    );
    const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'expenses-jd.csv';
    a.click();
  };

  return (
    <div className="container">
      <div className="header-row">
        <h2>Expense Tracker</h2>
        {transactions.length > 0 && (
          <button className="export-btn" onClick={exportToCSV}>
            Export CSV
          </button>
        )}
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

      <div className="history-header">
        <h3>History</h3>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="All">All Categories</option>
          <option value="Food">Food</option>
          <option value="Bills">Bills</option>
          <option value="Transport">Transport</option>
          <option value="Salary">Salary</option>
          <option value="Other">Other</option>
        </select>
      </div>

      <ul className="list">
        {filteredTransactions.length === 0 && (
          <p className="empty">No transactions found.</p>
        )}
        {filteredTransactions.map((t) => (
          <li key={t.id} className={t.amount < 0 ? 'minus' : 'plus'}>
            <div>
              <strong>{t.text}</strong>
              <small className="meta">
                {t.category || 'General'} • {t.date || 'Today'}
              </small>
            </div>
            <div className="right-side">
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
        <div className="form-control">
          <label>Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Food">Food</option>
            <option value="Bills">Bills</option>
            <option value="Transport">Transport</option>
            <option value="Salary">Salary</option>
            <option value="Other">Other</option>
          </select>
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
            placeholder="e.g., -5.500 or 850"
            required
          />
        </div>
        <button className="btn" type="submit">Add Transaction</button>
      </form>
    </div>
  );
}
