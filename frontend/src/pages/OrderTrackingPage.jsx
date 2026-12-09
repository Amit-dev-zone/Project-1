import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Search,
  Package,
  Truck,
  Store,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import { orderService } from '../api/orderService';
import Navbar from '../components/Navbar';

const STATUS_BADGE = {
  pending: 'bg-amber-950/80 text-amber-300 border-amber-800',
  authorized: 'bg-indigo-950/80 text-indigo-300 border-indigo-800',
  processing: 'bg-blue-950/80 text-blue-300 border-blue-800',
  shipped: 'bg-violet-950/80 text-violet-300 border-violet-800',
  delivered: 'bg-emerald-950/80 text-emerald-300 border-emerald-800',
  cancelled: 'bg-rose-950/80 text-rose-300 border-rose-800',
};

export default function OrderTrackingPage() {
  const { orderNumber: routeOrderNumber } = useParams();
  const [query, setQuery] = useState(routeOrderNumber || '');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('axlero_recent_orders') || '[]');
      if (Array.isArray(saved)) setRecentOrders(saved);
    } catch {
      setRecentOrders([]);
    }
  }, []);

  const lookupOrder = useCallback(async (orderNum) => {
    const clean = String(orderNum || '').trim();
    if (!clean) return;
    try {
      setLoading(true);
      setError(null);
      const res = await orderService.getOrderByNumber(clean);
      setOrder(res.data);
    } catch (err) {
      setOrder(null);
      setError(err.response?.data?.message || `No order found matching "${clean}"`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (routeOrderNumber) {
      setQuery(routeOrderNumber);
      lookupOrder(routeOrderNumber);
    }
  }, [routeOrderNumber, lookupOrder]);

  const handleSubmit = (e) => {
    e.preventDefault();
    lookupOrder(query);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 flex-1 w-full space-y-8">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-indigo-400" />
            <span>Back to Storefront</span>
          </Link>
        </div>

        {/* Lookup Box */}
        <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl space-y-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Track Multi-Vendor Order
            </h1>
            <p className="text-xs text-slate-400">
              Enter your Master Order Reference (e.g. AXL-123456) to inspect individual vendor dispatch statuses.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Enter Order Number (e.g. AXL-482910)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 disabled:opacity-50 transition-all"
            >
              {loading ? 'Searching...' : 'Track Order'}
            </button>
          </form>

          {recentOrders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-slate-500">Recent Orders:</span>
              {recentOrders.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    setQuery(num);
                    lookupOrder(num);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 font-mono text-xs border border-slate-700 transition-colors"
                >
                  {num}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="p-6 rounded-2xl bg-rose-950/40 border border-rose-900 flex items-center gap-3 text-sm text-rose-200">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Order Result */}
        {order && (
          <div className="space-y-6">
            {/* Master Summary */}
            <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-lg font-extrabold text-indigo-400">
                    {order.orderNumber}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold uppercase ${
                      STATUS_BADGE[order.status] || 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Placed on {new Date(order.createdAt).toLocaleString()}</span>
                </p>
              </div>

              <div className="text-right">
                <span className="text-[11px] text-slate-400 block">Grand Total</span>
                <span className="text-2xl font-extrabold text-white">
                  ${Number(order.totalAmount).toFixed(2)}
                </span>
                <span className="block text-[11px] text-emerald-400 uppercase font-semibold">
                  {order.paymentInfo?.method} • {order.paymentInfo?.status}
                </span>
              </div>
            </div>

            {/* Split Vendor Packages */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-indigo-400" />
                  <span>Vendor Dispatch Packages ({order.vendorSubOrders?.length || 0})</span>
                </h2>
                <span className="text-xs text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Split Fulfillment Verified</span>
                </span>
              </div>

              {order.vendorSubOrders?.map((pkg, idx) => (
                <div
                  key={pkg.vendorId}
                  className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/70">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                        <Store className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-sm font-bold text-white">{pkg.vendorName}</span>
                        <p className="text-[11px] text-slate-400">
                          Package {idx + 1} of {order.vendorSubOrders.length}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {pkg.trackingNumber && (
                        <span className="text-xs font-mono text-indigo-300 bg-indigo-950/60 border border-indigo-800/60 px-2.5 py-1 rounded-lg">
                          {pkg.trackingNumber}
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase ${
                          STATUS_BADGE[pkg.status] || 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {pkg.status}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {pkg.items?.map((it, i) => (
                      <div key={i} className="flex items-center justify-between text-xs text-slate-300">
                        <div className="flex items-center gap-2">
                          <Package className="w-3.5 h-3.5 text-indigo-400" />
                          <span className="text-white font-medium">{it.title}</span>
                          <span className="text-slate-500">× {it.quantity}</span>
                        </div>
                        <span className="font-semibold">${(it.price * it.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-800/60 flex justify-between text-xs">
                    <span className="text-slate-400">Package Subtotal</span>
                    <strong className="text-indigo-300">${Number(pkg.subtotal).toFixed(2)}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
