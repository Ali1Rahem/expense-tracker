import { useState, useEffect } from 'react';
import './App.css';

const CATEGORIES = ['General', 'Food', 'Bills', 'Transport', 'Shopping', 'Salary'];

export default function App() {
  const [transactions, setTransactions] = useState(() => {
    const saved = localStorage.getItem('transactions');
    return saved ? JSON.parse(saved) : [];
  });
  const [text, setText] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('General');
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
    };

    setTransactions([newTransaction, ...transactions]);
    setText('');
    setAmount('');
    setCategory('General');
  };

  const deleteTransaction = (id) => {
    setTransactions(transactions.filter((t) => t.id !== id));
  };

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
        {filteredTransactions.length === 0 && (
          <p className="empty">No transactions in this category.</p>
        )}
        {filteredTransactions.map((t) => (
          <li key={t.id} className={t.amount < 0 ? 'minus' : 'plus'}>
            <div className="item-info">
              <span>{t.text}</span>
              <span className="badge">{t.category || 'General'}</span>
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
