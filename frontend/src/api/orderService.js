import apiClient from './client';

export const orderService = {
  async checkout(payload) {
    const response = await apiClient.post('/orders/checkout', payload);
    return response.data;
  },

  async getOrderByNumber(orderNumber) {
    const response = await apiClient.get(`/orders/${encodeURIComponent(orderNumber)}`);
    return response.data;
  },

  async getVendorOrders() {
    const response = await apiClient.get('/orders/vendor');
    return response.data;
  },

  async updateVendorFulfillment(orderId, payload) {
    const response = await apiClient.patch(`/orders/${orderId}/vendor-status`, payload);
    return response.data;
  },
};
