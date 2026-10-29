import React, { useState, useEffect } from 'react';

export default function WalletDashboard({ userId }) {
  const [wallet, setWallet] = useState({ balance: 0, Ledgers: [] });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview'); // 'overview', 'deposit', 'transfer', 'withdraw'
  
  // Form states
  const [amount, setAmount] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [message, setMessage] = useState('');

  const fetchWallet = async () => {
    try {
      const res = await fetch(`/api/wallet/${userId}`);
      const data = await res.json();
      setWallet(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchWallet(); }, [userId]);

  const handleDeposit = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/wallet/deposit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, amount: Number(amount) })
    });
    const data = await res.json();
    if (res.ok) {
      alert('Deposit initialized successfully via OPay Gateway!');
      fetchWallet();
      setTab('overview');
    } else {
      alert(data.error);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/wallet/transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId: userId, recipientEmail, amount: Number(amount), message })
    });
    const data = await res.json();
    if (res.ok) {
      alert('Transfer successful!');
      fetchWallet();
      setTab('overview');
    } else {
      alert(data.error);
    }
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/wallet/withdraw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, amount: Number(amount), bankCode, accountNumber })
    });
    const data = await res.json();
    if (res.ok) {
      alert('Withdrawal request queued successfully to your bank!');
      fetchWallet();
      setTab('overview');
    } else {
      alert(data.error);
    }
  };

  if (loading) return <div className="p-6 text-center text-slate-400">Loading wallet...</div>;

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4">
      <div className="w-full p-4 sm:p-6 bg-slate-900 text-slate-100 rounded-2xl shadow-xl border border-slate-800">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold">My Wallet & Balance</h2>
            <p className="text-xs sm:text-sm text-slate-400">Fund your account, share credits with peers, or withdraw to bank.</p>
          </div>
          <div className="w-full sm:w-auto text-left sm:text-right bg-slate-800/50 sm:bg-transparent p-3 sm:p-0 rounded-xl border border-slate-800 sm:border-0">
            <span className="text-xs uppercase tracking-wider text-slate-400 block sm:inline">Available Balance</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400">₦{wallet.balance?.toLocaleString()}</div>
          </div>
        </div>

        {/* Navigation Tabs: Grid layout tailored for mobile screen width */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6 pb-3 border-b border-slate-800">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'deposit', label: 'Add Funds (Deposit)' },
            { id: 'transfer', label: 'P2P Share' },
            { id: 'withdraw', label: 'Bank Payout' }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-center transition-all ${
                tab === item.id 
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/30' 
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="w-full">
          {tab === 'overview' && (
            <div>
              <h3 className="text-base sm:text-lg font-semibold mb-4">Recent Transactions</h3>
              <div className="space-y-3">
                {wallet.Ledgers?.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-8">No transactions recorded yet.</p>
                ) : (
                  wallet.Ledgers?.map((item) => (
                    <div key={item.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 p-3.5 bg-slate-800/60 rounded-xl border border-slate-700/50">
                      <div>
                        <div className="font-medium text-sm text-slate-200">{item.type}</div>
                        <div className="text-xs text-slate-400">{item.description || item.reference}</div>
                      </div>
                      <div className={`font-bold text-sm sm:text-base ${item.type === 'DEPOSIT' || item.type === 'GIFT_RECEIVED' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {item.type === 'DEPOSIT' || item.type === 'GIFT_RECEIVED' ? '+' : '-'}₦{item.tokenAmount?.toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'deposit' && (
            <form onSubmit={handleDeposit} className="space-y-4 max-w-lg">
              <h3 className="text-lg font-semibold">Fund Wallet via OPay Gateway</h3>
              <p className="text-xs text-slate-400">Instantly deposit funds into your LearnLite wallet using card or bank transfer.</p>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Amount (₦)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="5000"
                  required
                />
              </div>
              <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-medium transition-colors">
                Proceed to OPay Cashier
              </button>
            </form>
          )}

          {tab === 'transfer' && (
            <form onSubmit={handleTransfer} className="space-y-4 max-w-lg">
              <h3 className="text-lg font-semibold">Share Balance with a Peer</h3>
              <p className="text-xs text-slate-400">Send money directly from your wallet to any classmate or friend on LearnLite.</p>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Recipient Email</label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="peer@nsuk.edu.ng"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Amount (₦)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="1000"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Note (Optional)</label>
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="Study group contribution"
                />
              </div>
              <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-medium transition-colors">
                Send Funds Now
              </button>
            </form>
          )}

          {tab === 'withdraw' && (
            <form onSubmit={handleWithdraw} className="space-y-4 max-w-lg">
              <h3 className="text-lg font-semibold">Withdraw to External Bank</h3>
              <p className="text-xs text-slate-400">Transfer your earnings or balance out to your personal bank account.</p>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Bank Code</label>
                <input
                  type="text"
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="e.g., 999992 (OPay) or 058 (GTB)"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Account Number</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="10-digit account number"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Amount (₦)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="2000"
                  required
                />
              </div>
              <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-medium transition-colors">
                Request Payout
              </button>
            </form>
          )}
        </div>

      </div>
    </div>
  );
}