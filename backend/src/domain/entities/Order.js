const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  AUTHORIZED: 'authorized',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
});

const PAYMENT_STATUS = Object.freeze({
  PENDING: 'pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  REFUNDED: 'refunded',
});

const VALID_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.AUTHORIZED, ORDER_STATUS.PROCESSING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.AUTHORIZED]: [ORDER_STATUS.PROCESSING, ORDER_STATUS.SHIPPED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PROCESSING]: [ORDER_STATUS.SHIPPED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.SHIPPED]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
});

class Order {
  constructor({
    id = null,
    orderNumber,
    customerId = null,
    customerInfo,
    vendorSubOrders = [],
    paymentInfo = {},
    totalAmount = null,
    status = ORDER_STATUS.PENDING,
    createdAt = new Date(),
    updatedAt = new Date(),
  }) {
    this.id = id;
    this.orderNumber = orderNumber || `AXL-${Math.floor(100000 + Math.random() * 900000)}`;
    this.customerId = customerId;
    this.customerInfo = customerInfo;
    this.vendorSubOrders = vendorSubOrders.map((sub) => ({
      vendorId: sub.vendorId,
      vendorName: sub.vendorName || 'Verified Merchant',
      items: (sub.items || []).map((item) => ({
        productId: item.productId,
        title: item.title,
        price: Number(item.price),
        quantity: Number(item.quantity),
        imageUrl: item.imageUrl || '',
      })),
      subtotal:
        sub.subtotal !== undefined
          ? Number(Number(sub.subtotal).toFixed(2))
          : Number(
              (sub.items || [])
                .reduce((sum, it) => sum + Number(it.price) * Number(it.quantity), 0)
                .toFixed(2)
            ),
      status: sub.status || ORDER_STATUS.PENDING,
      trackingNumber: sub.trackingNumber || null,
      dispatchedAt: sub.dispatchedAt || null,
    }));

    this.paymentInfo = {
      method: paymentInfo.method || 'card',
      status: paymentInfo.status || PAYMENT_STATUS.PENDING,
      transactionId: paymentInfo.transactionId || null,
      paidAt: paymentInfo.paidAt || null,
    };

    const computedTotal = Number(
      this.vendorSubOrders.reduce((sum, sub) => sum + sub.subtotal, 0).toFixed(2)
    );
    this.totalAmount = totalAmount !== null ? Number(Number(totalAmount).toFixed(2)) : computedTotal;
    this.status = status;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;

    this.validate();
  }

  validate() {
    if (!this.customerInfo || typeof this.customerInfo !== 'object') {
      throw new Error('Customer shipping information is required');
    }

    const requiredFields = ['fullName', 'email', 'address', 'city', 'postalCode', 'phone'];
    for (const field of requiredFields) {
      if (!this.customerInfo[field] || String(this.customerInfo[field]).trim().length === 0) {
        throw new Error(`Customer shipping ${field} is required`);
      }
    }

    if (!Array.isArray(this.vendorSubOrders) || this.vendorSubOrders.length === 0) {
      throw new Error('Order must contain at least one vendor sub-order');
    }

    for (const sub of this.vendorSubOrders) {
      if (!sub.vendorId) {
        throw new Error('Every vendor sub-order must have a valid vendorId');
      }
      if (!Array.isArray(sub.items) || sub.items.length === 0) {
        throw new Error(`Vendor sub-order for ${sub.vendorId} must contain at least one item`);
      }
      for (const item of sub.items) {
        if (!item.productId || !item.title || Number.isNaN(item.price) || item.price < 0 || !Number.isInteger(item.quantity) || item.quantity <= 0) {
          throw new Error(`Invalid item payload in vendor sub-order ${sub.vendorId}`);
        }
      }
      if (!Object.values(ORDER_STATUS).includes(sub.status)) {
        throw new Error(`Invalid sub-order status: ${sub.status}`);
      }
    }

    if (!Object.values(ORDER_STATUS).includes(this.status)) {
      throw new Error(`Invalid master order status: ${this.status}`);
    }

    if (!Object.values(PAYMENT_STATUS).includes(this.paymentInfo.status)) {
      throw new Error(`Invalid payment status: ${this.paymentInfo.status}`);
    }
  }

  static canTransition(currentStatus, nextStatus) {
    const allowed = VALID_TRANSITIONS[currentStatus] || [];
    return allowed.includes(nextStatus);
  }

  transitionSubOrderStatus(vendorId, newStatus, trackingNumber = null) {
    const subOrder = this.vendorSubOrders.find(
      (s) => String(s.vendorId) === String(vendorId)
    );

    if (!subOrder) {
      throw new Error(`Vendor sub-order not found for vendor ${vendorId}`);
    }

    if (!Order.canTransition(subOrder.status, newStatus)) {
      throw new Error(
        `Invalid order state transition from "${subOrder.status}" to "${newStatus}"`
      );
    }

    subOrder.status = newStatus;
    if (newStatus === ORDER_STATUS.SHIPPED) {
      subOrder.trackingNumber =
        trackingNumber || `TRK-${String(vendorId).slice(-4).toUpperCase()}-${Math.floor(10000 + Math.random() * 90000)}`;
      subOrder.dispatchedAt = new Date();
    }

    this._syncMasterStatus();
    this.updatedAt = new Date();
    return subOrder;
  }

  _syncMasterStatus() {
    const statuses = this.vendorSubOrders.map((s) => s.status);
    if (statuses.every((st) => st === ORDER_STATUS.DELIVERED)) {
      this.status = ORDER_STATUS.DELIVERED;
    } else if (statuses.every((st) => st === ORDER_STATUS.SHIPPED || st === ORDER_STATUS.DELIVERED)) {
      this.status = ORDER_STATUS.SHIPPED;
    } else if (statuses.every((st) => st === ORDER_STATUS.CANCELLED)) {
      this.status = ORDER_STATUS.CANCELLED;
    } else if (statuses.some((st) => st === ORDER_STATUS.PROCESSING || st === ORDER_STATUS.SHIPPED)) {
      this.status = ORDER_STATUS.PROCESSING;
    }
  }

  toJSON() {
    return {
      id: this.id,
      orderNumber: this.orderNumber,
      customerId: this.customerId,
      customerInfo: this.customerInfo,
      vendorSubOrders: this.vendorSubOrders,
      paymentInfo: this.paymentInfo,
      totalAmount: this.totalAmount,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

module.exports = { Order, ORDER_STATUS, PAYMENT_STATUS, VALID_TRANSITIONS };
