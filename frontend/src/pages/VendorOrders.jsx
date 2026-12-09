import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  DollarSign,
  AlertCircle,
  MapPin,
  Search,
  RefreshCw,
  X,
} from 'lucide-react';
import { orderService } from '../api/orderService';

const STATUS_TABS = ['all', 'pending', 'processing', 'shipped', 'delivered'];

const STATUS_BADGE_MAP = {
  pending: 'bg-amber-950/80 text-amber-300 border-amber-800',
  authorized: 'bg-indigo-950/80 text-indigo-300 border-indigo-800',
  processing: 'bg-blue-950/80 text-blue-300 border-blue-800',
  shipped: 'bg-violet-950/80 text-violet-300 border-violet-800',
  delivered: 'bg-emerald-950/80 text-emerald-300 border-emerald-800',
  cancelled: 'bg-rose-950/80 text-rose-300 border-rose-800',
};

export default function VendorOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Dispatch Modal State
  const [dispatchModal, setDispatchModal] = useState(null); // { orderId, orderNumber, currentStatus }
  const [trackingInput, setTrackingInput] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await orderService.getVendorOrders();
      setOrders(res.data || []);
    } catch (err) {
      console.error('Failed to load vendor orders:', err);
      setError(err.response?.data?.message || 'Unable to load vendor orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    const pendingOrProcessing = orders.filter((o) =>
      ['pending', 'authorized', 'processing'].includes(o.subOrder?.status)
    ).length;
    const shippedCount = orders.filter((o) => o.subOrder?.status === 'shipped').length;
    const totalRevenue = orders.reduce((sum, o) => sum + (o.subOrder?.subtotal || 0), 0);
    return { totalOrders, pendingOrProcessing, shippedCount, totalRevenue };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const subStatus = order.subOrder?.status || '';
      const matchesStatus = statusFilter === 'all' || subStatus === statusFilter;
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        order.orderNumber?.toLowerCase().includes(q) ||
        order.customerInfo?.fullName?.toLowerCase().includes(q) ||
        order.subOrder?.items?.some((it) => it.title?.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [orders, statusFilter, searchTerm]);

  const handleStatusUpdate = async (orderId, newStatus, trackingNumber = null) => {
    try {
      setUpdatingId(orderId);
      const res = await orderService.updateVendorFulfillment(orderId, {
        status: newStatus,
        ...(trackingNumber ? { trackingNumber } : {}),
      });
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? res.data : o))
      );
      showToast(res.message || `Order marked as ${newStatus}`);
      setDispatchModal(null);
      setTrackingInput('');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update fulfillment status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Vendor Fulfillment Orders</h1>
          <p className="text-xs text-slate-400 mt-1">
            Isolated order queue showing only your store&apos;s line items and dispatch status.
          </p>
        </div>

        <button
          onClick={fetchOrders}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-950/70 border-rose-800 text-rose-200'
              : 'bg-emerald-950/70 border-emerald-800 text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400">Total Sub-Orders</span>
            <p className="text-2xl font-bold text-white mt-1">{metrics.totalOrders}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400">To Fulfill</span>
            <p className="text-2xl font-bold text-amber-400 mt-1">{metrics.pendingOrProcessing}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400">In Transit (Shipped)</span>
            <p className="text-2xl font-bold text-violet-400 mt-1">{metrics.shippedCount}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-400">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400">Vendor Revenue</span>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
              ${metrics.totalRevenue.toFixed(2)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 p-3 rounded-2xl">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors ${
                statusFilter === tab
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search order #, customer, item..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-40 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-rose-950/30 border border-rose-900 text-center space-y-2">
          <AlertCircle className="w-7 h-7 text-rose-400 mx-auto" />
          <p className="text-xs text-rose-300">{error}</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-12 rounded-3xl bg-slate-900/40 border border-slate-800 text-center space-y-2">
          <Package className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-slate-300">No vendor orders found</h3>
          <p className="text-xs text-slate-500">
            Incoming customer orders containing your products will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const sub = order.subOrder;
            const statusClass =
              STATUS_BADGE_MAP[sub?.status] || 'bg-slate-800 text-slate-300 border-slate-700';

            return (
              <div
                key={order.orderId}
                className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-4"
              >
                {/* Top Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-indigo-400">
                      {order.orderNumber}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold uppercase ${statusClass}`}>
                      {sub?.status}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Payment: <strong className="text-slate-300 uppercase">{order.paymentStatus}</strong>
                    </span>
                  </div>

                  <div className="text-xs text-slate-400">
                    {new Date(order.createdAt).toLocaleDateString()} • Vendor Subtotal:{' '}
                    <strong className="text-white text-sm">${sub?.subtotal?.toFixed(2)}</strong>
                  </div>
                </div>

                {/* Line Items & Shipping */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2 space-y-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Items to Fulfill
                    </span>
                    <div className="divide-y divide-slate-800/60 bg-slate-950/60 rounded-xl p-3 border border-slate-800/60">
                      {sub?.items?.map((item, idx) => (
                        <div key={idx} className="py-1.5 flex items-center justify-between text-xs">
                          <span className="text-slate-200 font-medium">
                            {item.title} <span className="text-slate-500">× {item.quantity}</span>
                          </span>
                          <span className="font-semibold text-white">
                            ${(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 text-xs bg-slate-950/60 rounded-xl p-3 border border-slate-800/60">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Ship To</span>
                    </div>
                    <p className="font-semibold text-white">{order.customerInfo?.fullName}</p>
                    <p className="text-slate-400">{order.customerInfo?.address}</p>
                    <p className="text-slate-400">
                      {order.customerInfo?.city}, {order.customerInfo?.state}{' '}
                      {order.customerInfo?.postalCode}
                    </p>
                    {sub?.trackingNumber && (
                      <p className="pt-1 text-indigo-300 font-mono text-[11px]">
                        Tracking: {sub.trackingNumber}
                      </p>
                    )}
                  </div>
                </div>

                {/* Fulfillment Action Buttons */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800/60">
                  {sub?.status === 'pending' && (
                    <button
                      onClick={() => handleStatusUpdate(order.orderId, 'processing')}
                      disabled={updatingId === order.orderId}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      Start Processing
                    </button>
                  )}

                  {['pending', 'authorized', 'processing'].includes(sub?.status) && (
                    <button
                      onClick={() => {
                        setDispatchModal({
                          orderId: order.orderId,
                          orderNumber: order.orderNumber,
                        });
                        setTrackingInput('');
                      }}
                      disabled={updatingId === order.orderId}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Dispatch & Ship</span>
                    </button>
                  )}

                  {sub?.status === 'shipped' && (
                    <button
                      onClick={() => handleStatusUpdate(order.orderId, 'delivered')}
                      disabled={updatingId === order.orderId}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Delivered</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dispatch Modal */}
      {dispatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Dispatch Order {dispatchModal.orderNumber}
              </h3>
              <button
                onClick={() => setDispatchModal(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Enter a carrier tracking number (leave blank to auto-generate an Axlero tracking reference).
            </p>

            <input
              type="text"
              placeholder="e.g. TRK-FEDEX-882190"
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDispatchModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  handleStatusUpdate(
                    dispatchModal.orderId,
                    'shipped',
                    trackingInput.trim() || null
                  )
                }
                disabled={updatingId === dispatchModal.orderId}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
              >
                Confirm Shipment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
