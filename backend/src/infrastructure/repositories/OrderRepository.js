const OrderModel = require('../models/OrderModel');
const { Order } = require('../../domain/entities/Order');

class OrderRepository {
  constructor(model = OrderModel) {
    this.model = model;
  }

  _toEntity(doc) {
    if (!doc) return null;

    return new Order({
      id: doc._id.toString(),
      orderNumber: doc.orderNumber,
      customerId: doc.customerId ? doc.customerId.toString() : null,
      customerInfo: {
        fullName: doc.customerInfo.fullName,
        email: doc.customerInfo.email,
        phone: doc.customerInfo.phone,
        address: doc.customerInfo.address,
        city: doc.customerInfo.city,
        state: doc.customerInfo.state || '',
        postalCode: doc.customerInfo.postalCode,
      },
      vendorSubOrders: (doc.vendorSubOrders || []).map((sub) => ({
        vendorId: sub.vendorId?._id ? sub.vendorId._id.toString() : sub.vendorId.toString(),
        vendorName: sub.vendorName,
        items: (sub.items || []).map((item) => ({
          productId: item.productId?._id ? item.productId._id.toString() : item.productId.toString(),
          title: item.title,
          price: item.price,
          quantity: item.quantity,
          imageUrl: item.imageUrl || '',
        })),
        subtotal: sub.subtotal,
        status: sub.status,
        trackingNumber: sub.trackingNumber || null,
        dispatchedAt: sub.dispatchedAt || null,
      })),
      paymentInfo: {
        method: doc.paymentInfo?.method || 'card',
        status: doc.paymentInfo?.status || 'pending',
        transactionId: doc.paymentInfo?.transactionId || null,
        paidAt: doc.paymentInfo?.paidAt || null,
      },
      totalAmount: doc.totalAmount,
      status: doc.status,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  async create(orderData) {
    const doc = await this.model.create(orderData);
    return this._toEntity(doc);
  }

  async findById(id) {
    const doc = await this.model.findById(id);
    return this._toEntity(doc);
  }

  async findByOrderNumber(orderNumber) {
    const doc = await this.model.findOne({ orderNumber });
    return this._toEntity(doc);
  }

  async findByCustomer({ customerId, email } = {}) {
    const orClauses = [];
    if (customerId) orClauses.push({ customerId });
    if (email) orClauses.push({ 'customerInfo.email': email.toLowerCase().trim() });
    if (orClauses.length === 0) return [];

    const docs = await this.model
      .find({ $or: orClauses })
      .sort({ createdAt: -1 });
    return docs.map((doc) => this._toEntity(doc));
  }

  async findByVendor(vendorId) {
    const docs = await this.model
      .find({ 'vendorSubOrders.vendorId': vendorId })
      .sort({ createdAt: -1 });
    return docs.map((doc) => this._toEntity(doc));
  }

  async save(orderEntity) {
    const doc = await this.model.findByIdAndUpdate(
      orderEntity.id,
      {
        $set: {
          vendorSubOrders: orderEntity.vendorSubOrders,
          paymentInfo: orderEntity.paymentInfo,
          status: orderEntity.status,
        },
      },
      { new: true, runValidators: true }
    );
    return this._toEntity(doc);
  }
}

module.exports = OrderRepository;
