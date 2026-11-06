import { useEffect, useState } from 'react';
import API from '../../api/axios';
import { NAIRA_PER_COIN, OPAY_DEPOSIT_FEE } from '../../constants/economy';

const txIcon = { COIN_PURCHASE: '🛒', ROYALTY_PAYOUT: '⭐', CREATOR_STIPEND: '💰', TIKTOK_REWARD: '🎵', OPAY_DEPOSIT_FEE: '💳' };

export default function CoinPanel() {
  const [balance, setBalance] = useState({ coinBalance: 0, royaltiesBalance: 0, nairaBalance: 0 });
  const [transactions, setTransactions] = useState([]);
  const [modal, setModal] = useState(null);
  const [amount, setAmount] = useState('');
  const [coins, setCoins] = useState('');
  const [message, setMessage] = useState('');
  const refresh = async () => {
    try {
      const [{ data: wallet }, { data: history }] = await Promise.all([API.get('/v1/wallet/coins'), API.get('/v1/wallet/coins/history?page=1')]);
      setBalance(wallet.data || wallet);
      setTransactions(history.transactions || history.data?.transactions || []);
    } catch (requestError) { setMessage(requestError.response?.data?.message || 'Unable to load coin wallet.'); }
  };
  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const submit = async (event) => {
    event.preventDefault();
    try {
      const response = modal === 'deposit'
        ? await API.post('/v1/wallet/deposit', { amount: Number(amount) })
        : await API.post('/v1/wallet/coins/buy', { coins: Number(coins) });
      setMessage(response.data.message || 'Transaction completed.');
      setModal(null); setAmount(''); setCoins(''); await refresh();
    } catch (requestError) { setMessage(requestError.response?.data?.message || 'Transaction failed.'); }
  };
  return <div className="space-y-5"><div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{[['Coins 🪙', balance.coinBalance, 'text-yellow-400'], ['Royalties ⭐', Number(balance.royaltiesBalance || 0).toLocaleString(), 'text-purple-400'], ['Balance ₦', `₦${Number(balance.nairaBalance || 0).toLocaleString()}`, 'text-emerald-400']].map(([label, value, color]) => <div key={label} className="rounded-xl border border-slate-800 bg-slate-800/70 p-4"><p className="text-xs text-slate-400">{label}</p><p className={`mt-2 text-2xl font-black ${color}`}>{value}</p></div>)}</div><p className="text-xs text-slate-500">1,000 Royalties = 1 Coin (₦{NAIRA_PER_COIN.toLocaleString()}) · 10 Royalties = ₦1</p><div className="flex gap-3"><button onClick={() => setModal('deposit')} className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white">Deposit Naira</button><button onClick={() => setModal('buy')} className="flex-1 rounded-xl bg-yellow-500 py-2.5 text-sm font-semibold text-white">Buy Coins 🪙</button></div>{message && <p className="text-sm text-slate-300">{message}</p>}<div><h3 className="mb-3 font-bold text-white">Coin Transactions</h3><div className="space-y-2">{transactions.length === 0 ? <p className="text-sm text-slate-500">No transactions recorded yet.</p> : transactions.map((transaction) => <div key={transaction.id} className="flex justify-between rounded-xl bg-slate-800/60 p-3 text-sm"><span>{txIcon[transaction.type] || '•'} {transaction.description || transaction.type}</span><span className="text-slate-400">{transaction.amount || transaction.nairaValue || 0}</span></div>)}</div></div>{modal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"><form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-slate-900 p-6"><h2 className="mb-3 text-lg font-bold text-white">{modal === 'deposit' ? 'Deposit Naira' : 'Buy Coins'}</h2>{modal === 'deposit' && <p className="mb-3 text-xs text-yellow-400">⚠️ A ₦{OPAY_DEPOSIT_FEE} gateway processing fee applies to all OPay deposits.</p>}<input type="number" min="1" required value={modal === 'deposit' ? amount : coins} onChange={(e) => modal === 'deposit' ? setAmount(e.target.value) : setCoins(e.target.value)} placeholder={modal === 'deposit' ? 'Amount in Naira' : 'Number of coins'} className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white" /><div className="mt-4 flex gap-2"><button type="button" onClick={() => setModal(null)} className="flex-1 rounded-xl bg-slate-700 py-2 text-sm text-white">Cancel</button><button className="flex-1 rounded-xl bg-emerald-600 py-2 text-sm font-semibold text-white">Confirm</button></div></form></div>}</div>;
}
