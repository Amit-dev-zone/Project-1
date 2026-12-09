const { User, ROLES } = require('../src/domain/entities/User');
const { Product, PRODUCT_STATUS } = require('../src/domain/entities/Product');
const { Order, ORDER_STATUS, PAYMENT_STATUS } = require('../src/domain/entities/Order');
const PasswordHasher = require('../src/infrastructure/security/PasswordHasher');
const TokenService = require('../src/infrastructure/security/TokenService');
const UserService = require('../src/application/services/UserService');
const ProductService = require('../src/application/services/ProductService');
const OrderService = require('../src/application/services/OrderService');
const PaymentService = require('../src/infrastructure/services/PaymentService');
const OrderController = require('../src/interfaces/controllers/orderController');
const UserModel = require('../src/infrastructure/models/UserModel');
const ProductModel = require('../src/infrastructure/models/ProductModel');
const OrderModel = require('../src/infrastructure/models/OrderModel');
const { auth, createAuthMiddleware } = require('../src/interfaces/middleware/auth');
const { authorize } = require('../src/interfaces/middleware/rbac');
const { validate, registerSchema, loginSchema, createProductSchema, checkoutSchema, updateFulfillmentSchema } = require('../src/interfaces/middleware/validate');
const app = require('../src/app');

async function runVerification() {
  console.log('='.repeat(65));
  console.log('🚀 RUNNING COMPREHENSIVE BACKEND VERIFICATION SUITE');
  console.log('='.repeat(65));
  let passed = 0;
  let total = 0;

  function assert(condition, testName) {
    total++;
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}`);
      process.exitCode = 1;
    }
  }

  // 1. Domain Entities
  console.log('\n[1] Pure Domain Entities:');
  const user = new User({
    name: 'Test Vendor',
    email: 'vendor@axlero.com',
    role: ROLES.VENDOR,
  });
  assert(user.isVendor() === true, 'User entity correctly identifies VENDOR role');
  assert(user.toPublicJSON().passwordHash === undefined, 'User toPublicJSON omits password hash');

  const product = new Product({
    vendorId: 'vendor-123',
    title: 'Wireless Earbuds',
    price: 79.99,
    stock: 15,
    category: 'Audio',
    imageUrl: '/uploads/products/earbuds.jpg',
  });
  assert(product.isInStock() === true, 'Product entity correctly reports in-stock status');
  assert(product.imageUrl === '/uploads/products/earbuds.jpg', 'Product entity stores and returns imageUrl');
  product.decreaseStock(5);
  assert(product.stock === 10, 'Product stock decreases correctly from 15 to 10');

  // 2. Mongoose Schemas
  console.log('\n[2] Infrastructure Mongoose Models:');
  assert(typeof UserModel.schema === 'object', 'UserModel Mongoose schema loaded');
  assert(typeof ProductModel.schema === 'object', 'ProductModel Mongoose schema loaded');
  assert(ProductModel.schema.paths.imageUrl !== undefined, 'ProductModel schema includes imageUrl field');

  // 3. Security Layer
  console.log('\n[3] Security Layer:');
  const hasher = new PasswordHasher(8);
  const plainPass = 'VendorSecurePass#2026';
  const hashed = await hasher.hash(plainPass);
  const isMatch = await hasher.compare(plainPass, hashed);
  assert(isMatch === true, 'PasswordHasher securely hashes and compares passwords');

  const tokenService = new TokenService('jwt_secret_key_with_at_least_32_characters_long_for_test', '2h');
  const vendorToken = tokenService.generateToken({ id: 'user-vendor-1', role: ROLES.VENDOR, email: 'vendor@axlero.com' });
  const decoded = tokenService.verifyToken(vendorToken);
  assert(decoded.id === 'user-vendor-1' && decoded.role === ROLES.VENDOR, 'TokenService encodes and decodes JWT with RBAC role');

  // 4. HTTP Middleware & RBAC
  console.log('\n[4] HTTP Middleware & RBAC Verification:');
  const mockReqValid = { body: { name: 'Valid User', email: 'valid@axlero.com', password: 'password123' } };
  let validateSuccess = false;
  validate(registerSchema)(mockReqValid, {}, () => { validateSuccess = true; });
  assert(validateSuccess, 'Zod validate middleware passes valid registration body');

  const mockProductValid = { body: { title: 'Smartphone', price: '499.99', stock: '25', category: 'Mobile' } };
  let productValidateSuccess = false;
  validate(createProductSchema)(mockProductValid, {}, () => { productValidateSuccess = true; });
  assert(productValidateSuccess && mockProductValid.body.price === 499.99, 'Zod validate parses and coerces product multipart numbers');

  const authMiddleware = createAuthMiddleware(tokenService);
  let authPass = false;
  const reqWithToken = { headers: { authorization: `Bearer ${vendorToken}` } };
  authMiddleware(reqWithToken, {}, () => { authPass = true; });
  assert(authPass && reqWithToken.user.role === ROLES.VENDOR, 'Auth middleware verifies Bearer token and sets req.user');

  const rbacVendorGuard = authorize(ROLES.VENDOR, ROLES.ADMIN);
  let rbacVendorPass = false;
  rbacVendorGuard({ user: { role: ROLES.VENDOR } }, {}, () => { rbacVendorPass = true; });
  assert(rbacVendorPass, 'RBAC middleware permits VENDOR accessing vendor route');

  let rbacDenyStatus = 0;
  rbacVendorGuard({ user: { role: ROLES.CUSTOMER } }, { status(c) { rbacDenyStatus = c; return { json() {} }; } }, () => {});
  assert(rbacDenyStatus === 403, 'RBAC middleware forbids CUSTOMER from accessing vendor route with 403');

  // 5. Vendor Isolation & Product Service
  console.log('\n[5] Multi-Vendor Isolation Verification:');
  const mockDb = [];
  const mockProductRepo = {
    async create(data) {
      const p = new Product({ id: `p-${mockDb.length + 1}`, ...data });
      mockDb.push(p);
      return p;
    },
    async findById(id) {
      return mockDb.find((p) => p.id === id) || null;
    },
    async findByVendorId(vendorId) {
      return mockDb.filter((p) => p.vendorId === vendorId);
    },
    async update(id, vendorId, updateData) {
      const p = mockDb.find((item) => item.id === id && item.vendorId === vendorId);
      if (!p) return null;
      Object.assign(p, updateData);
      return p;
    },
    async delete(id, vendorId) {
      const idx = mockDb.findIndex((item) => item.id === id && item.vendorId === vendorId);
      if (idx === -1) return false;
      mockDb.splice(idx, 1);
      return true;
    },
    async findAll({ category, minPrice, maxPrice, vendorId, search, status, inStockOnly, page = 1, limit = 12 } = {}) {
      let filtered = [...mockDb];
      if (status) filtered = filtered.filter((p) => p.status === status);
      if (inStockOnly) filtered = filtered.filter((p) => p.stock > 0);
      if (vendorId) filtered = filtered.filter((p) => p.vendorId === vendorId);
      if (category && category !== 'ALL') {
        filtered = filtered.filter((p) => (p.category || '').toLowerCase() === category.toLowerCase());
      }
      if (minPrice !== undefined) filtered = filtered.filter((p) => p.price >= minPrice);
      if (maxPrice !== undefined) filtered = filtered.filter((p) => p.price <= maxPrice);
      if (search && search.trim()) {
        const s = search.toLowerCase();
        filtered = filtered.filter((p) => (p.title || '').toLowerCase().includes(s) || (p.description || '').toLowerCase().includes(s));
      }
      const total = filtered.length;
      return {
        products: filtered.slice((page - 1) * limit, page * limit),
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
      };
    },
  };

  const productService = new ProductService({ productRepository: mockProductRepo });

  // Vendor 1 creates product
  const v1Product = await productService.createProduct('vendor-1', {
    title: 'Vendor 1 Shoes',
    price: 89.99,
    stock: 20,
    category: 'Footwear',
  });
  assert(v1Product.vendorId === 'vendor-1', 'Product created and linked to Vendor 1');

  // Vendor 2 attempts to edit Vendor 1's product -> must fail!
  let crossVendorEditBlocked = false;
  try {
    await productService.updateProduct(v1Product.id, 'vendor-2', { price: 10 });
  } catch (err) {
    crossVendorEditBlocked = err.statusCode === 404;
  }
  assert(crossVendorEditBlocked, 'Multi-vendor isolation: Vendor 2 blocked from editing Vendor 1 product');

  // Vendor 2 attempts to delete Vendor 1's product -> must fail!
  let crossVendorDeleteBlocked = false;
  try {
    await productService.deleteProduct(v1Product.id, 'vendor-2');
  } catch (err) {
    crossVendorDeleteBlocked = err.statusCode === 404;
  }
  assert(crossVendorDeleteBlocked, 'Multi-vendor isolation: Vendor 2 blocked from deleting Vendor 1 product');

  // Vendor 1 updates their own product -> must succeed!
  const updatedProduct = await productService.updateProduct(v1Product.id, 'vendor-1', { price: 79.99 });
  assert(updatedProduct.price === 79.99, 'Vendor 1 successfully updates own product');

  // 6. Consumer Storefront & Advanced Filtering (Week 3 Day 1)
  console.log('\n[6] Consumer Storefront & Advanced Filtering API:');
  // Seed mock products
  await productService.createProduct('vendor-1', {
    title: 'Running Shoes Pro',
    price: 120.0,
    stock: 10,
    category: 'Footwear',
  });
  await productService.createProduct('vendor-2', {
    title: 'Mechanical Keyboard RGB',
    price: 89.0,
    stock: 5,
    category: 'Electronics',
  });
  await productService.createProduct('vendor-2', {
    title: 'Wireless Gaming Mouse',
    price: 45.0,
    stock: 0, // Out of stock
    category: 'Electronics',
  });

  // Verify only active and in-stock items returned by default
  const publicAll = await productService.getPublicProducts({});
  const hasOutOfStock = publicAll.products.some((p) => p.stock === 0);
  assert(!hasOutOfStock, 'Public storefront discovery filters out items with stock === 0');

  // Verify Category Filter
  const footwearResults = await productService.getPublicProducts({ category: 'Footwear' });
  const allFootwear = footwearResults.products.every((p) => p.category.toLowerCase() === 'footwear');
  assert(allFootwear && footwearResults.products.length >= 2, 'ProductService filters public products by category');

  // Verify Price Range Filter
  const priceFiltered = await productService.getPublicProducts({ minPrice: 80, maxPrice: 100 });
  const inPriceRange = priceFiltered.products.every((p) => p.price >= 80 && p.price <= 100);
  assert(inPriceRange && priceFiltered.products.length >= 1, 'ProductService filters public products by price range (minPrice & maxPrice)');

  // Verify Search Query Filter
  const searchResults = await productService.getPublicProducts({ search: 'Keyboard' });
  const matchedKeyword = searchResults.products.every((p) => p.title.toLowerCase().includes('keyboard'));
  assert(matchedKeyword && searchResults.products.length === 1, 'ProductService searches products by title/description keyword');

  // Verify Vendor Isolation in Public Filtering
  const vendor2Results = await productService.getPublicProducts({ vendorId: 'vendor-2' });
  const allVendor2 = vendor2Results.products.every((p) => p.vendorId === 'vendor-2');
  assert(allVendor2 && vendor2Results.products.length >= 1, 'ProductService filters products by vendorId');

  // 7. Express App & Documentation Assets
  console.log('\n[7] Express App & Documentation Assets:');
  assert(typeof app === 'function', 'Express app initialized successfully');
  assert(Boolean(app.router || app._router), 'Express app loaded middleware and route stacks');

  const openapi = require('../docs/openapi.json');
  const postman = require('../docs/postman_collection.json');
  const totalPostmanRequests = postman.item.reduce(
    (acc, it) => acc + (Array.isArray(it.item) ? it.item.length : 1),
    0
  );
  assert(openapi.openapi.startsWith('3.') && Object.keys(openapi.paths).length >= 5, 'OpenAPI 3.0 specification contains documented routes');
  assert(Boolean(postman.info.name) && totalPostmanRequests >= 8, 'Postman Collection v2.1 contains test request suite');

  // 8. Order Domain Entity & State Machine (Week 4 Day 1)
  console.log('\n[8] Order Domain Entity & State Machine (Week 4 Day 1):');
  assert(typeof OrderModel.schema === 'object' && OrderModel.schema.paths.vendorSubOrders !== undefined, 'OrderModel Mongoose schema loaded with vendorSubOrders');

  const multiVendorOrder = new Order({
    customerInfo: {
      fullName: 'Alice Shopper',
      email: 'alice@example.com',
      phone: '+1-555-0199',
      address: '742 Evergreen Terrace',
      city: 'Springfield',
      postalCode: '62704',
    },
    vendorSubOrders: [
      {
        vendorId: 'vendor-1',
        vendorName: 'Apex Footwear',
        items: [{ productId: 'p1', title: 'Running Shoes', price: 100.0, quantity: 2 }],
      },
      {
        vendorId: 'vendor-2',
        vendorName: 'AudioTech Hub',
        items: [{ productId: 'p2', title: 'Wireless Earbuds', price: 50.0, quantity: 1 }],
      },
    ],
    paymentInfo: { method: 'card', status: PAYMENT_STATUS.COMPLETED, transactionId: 'TXN_TEST_01' },
  });

  assert(multiVendorOrder.totalAmount === 250.0, 'Order entity accurately computes totalAmount across multiple vendor sub-orders');
  assert(multiVendorOrder.vendorSubOrders.length === 2, 'Order partitions line items into isolated vendor sub-orders');

  // Valid transition: PENDING -> PROCESSING -> SHIPPED
  multiVendorOrder.transitionSubOrderStatus('vendor-1', ORDER_STATUS.PROCESSING);
  const v1Sub = multiVendorOrder.transitionSubOrderStatus('vendor-1', ORDER_STATUS.SHIPPED);
  assert(v1Sub.status === ORDER_STATUS.SHIPPED && Boolean(v1Sub.trackingNumber), 'Order state machine transitions vendor-1 sub-order to SHIPPED with tracking number');

  // Master status syncs when all sub-orders ship
  multiVendorOrder.transitionSubOrderStatus('vendor-2', ORDER_STATUS.PROCESSING);
  multiVendorOrder.transitionSubOrderStatus('vendor-2', ORDER_STATUS.SHIPPED);
  assert(multiVendorOrder.status === ORDER_STATUS.SHIPPED, 'Master order status automatically syncs to SHIPPED when all vendor packages ship');

  // Invalid transition: SHIPPED -> PENDING must throw
  let invalidTransitionBlocked = false;
  try {
    multiVendorOrder.transitionSubOrderStatus('vendor-1', ORDER_STATUS.PENDING);
  } catch (err) {
    invalidTransitionBlocked = err.message.includes('Invalid order state transition');
  }
  assert(invalidTransitionBlocked, 'Order state machine rejects invalid backward transition (SHIPPED -> PENDING)');

  // 9. OrderService Split Settlement, Stock Decrement & Vendor Isolation (Week 4 Day 2)
  console.log('\n[9] OrderService Split Settlement & Vendor Isolation (Week 4 Day 2):');
  const mockOrderDb = [];
  const mockOrderRepo = {
    async create(orderData) {
      const entity = new Order({ id: `ord-${mockOrderDb.length + 1}`, ...orderData });
      mockOrderDb.push(entity);
      return entity;
    },
    async findById(id) {
      return mockOrderDb.find((o) => o.id === id) || null;
    },
    async findByVendor(vendorId) {
      return mockOrderDb.filter((o) => o.vendorSubOrders.some((s) => s.vendorId === vendorId));
    },
    async save(orderEntity) {
      const idx = mockOrderDb.findIndex((o) => o.id === orderEntity.id);
      if (idx !== -1) mockOrderDb[idx] = orderEntity;
      return orderEntity;
    },
  };

  const orderService = new OrderService({
    orderRepository: mockOrderRepo,
    productRepository: mockProductRepo,
  });

  // Fetch seeded products from mockDb (vendor-1: Running Shoes Pro @120 stock 10; vendor-2: Mechanical Keyboard RGB @89 stock 5)
  const shoesProduct = mockDb.find((p) => p.title === 'Running Shoes Pro');
  const keyboardProduct = mockDb.find((p) => p.title === 'Mechanical Keyboard RGB');

  const placedOrder = await orderService.createOrder({
    customerId: 'cust-101',
    customerInfo: {
      fullName: 'Bob Buyer',
      email: 'bob@example.com',
      phone: '+1-555-0123',
      address: '100 Market St',
      city: 'San Francisco',
      postalCode: '94105',
    },
    items: [
      { productId: shoesProduct.id, quantity: 2 },
      { productId: keyboardProduct.id, quantity: 1 },
    ],
    paymentInfo: {
      method: 'card',
      status: PAYMENT_STATUS.COMPLETED,
      transactionId: 'TXN_DAY2_001',
    },
  });

  assert(placedOrder.vendorSubOrders.length === 2, 'OrderService splits multi-vendor cart into 2 discrete vendorSubOrders');
  assert(placedOrder.totalAmount === 329, 'OrderService computes totalAmount strictly server-side ($240 + $89 = $329)');
  assert(shoesProduct.stock === 8 && keyboardProduct.stock === 4, 'OrderService atomically decrements product inventory stock');

  // Insufficient stock check (keyboardProduct has 4 left)
  let stockGuardTriggered = false;
  try {
    await orderService.createOrder({
      customerInfo: {
        fullName: 'Bob Buyer',
        email: 'bob@example.com',
        phone: '+1-555-0123',
        address: '100 Market St',
        city: 'San Francisco',
        postalCode: '94105',
      },
      items: [{ productId: keyboardProduct.id, quantity: 99 }],
    });
  } catch (err) {
    stockGuardTriggered = err.statusCode === 400 && err.message.includes('Insufficient stock');
  }
  assert(stockGuardTriggered, 'OrderService rejects checkout when requested quantity exceeds available stock');

  // Vendor isolation check on getVendorOrders
  const v1Orders = await orderService.getVendorOrders('vendor-1');
  assert(
    v1Orders.length === 1 &&
      v1Orders[0].subOrder.vendorId === 'vendor-1' &&
      v1Orders[0].subOrder.items.length === 1 &&
      v1Orders[0].vendorSubOrders === undefined,
    'OrderService.getVendorOrders isolates vendor-1 sub-order without exposing vendor-2 items'
  );

  // Vendor-2 updates its own fulfillment status to SHIPPED
  const updatedV2 = await orderService.updateVendorFulfillment(placedOrder.id, 'vendor-2', {
    status: ORDER_STATUS.SHIPPED,
    trackingNumber: 'TRK-V2-99881',
  });
  assert(
    updatedV2.subOrder.status === ORDER_STATUS.SHIPPED && updatedV2.subOrder.trackingNumber === 'TRK-V2-99881',
    'OrderService updates vendor-2 sub-order fulfillment status and tracking number'
  );

  // 10. Mock Payment Gateway & Checkout API (Week 4 Day 3)
  console.log('\n[10] Mock Payment Gateway & Checkout API (Week 4 Day 3):');
  const paymentService = new PaymentService();

  const cardPayment = await paymentService.processPayment({
    amount: 150,
    method: 'card',
    paymentDetails: { cardNumber: '4532 1111 2222 8892' },
  });
  assert(
    cardPayment.status === PAYMENT_STATUS.COMPLETED && cardPayment.transactionId.startsWith('TXN_CARD_'),
    'PaymentService authorizes valid card and generates TXN_CARD_ reference'
  );

  let cardDeclined = false;
  try {
    await paymentService.processPayment({
      amount: 150,
      method: 'card',
      paymentDetails: { cardNumber: '4532 1111 2222 0000' },
    });
  } catch (err) {
    cardDeclined = err.statusCode === 402;
  }
  assert(cardDeclined, 'PaymentService rejects declined test card ending in 0000 with 402');

  const codPayment = await paymentService.processPayment({ amount: 89, method: 'cod' });
  assert(
    codPayment.status === PAYMENT_STATUS.PENDING && codPayment.transactionId.startsWith('COD_'),
    'PaymentService handles Cash on Delivery with pending payment status'
  );

  // Zod checkoutSchema validation
  const mockCheckoutReq = {
    body: {
      customerInfo: {
        fullName: 'Claire Customer',
        email: 'claire@example.com',
        phone: '+1-555-8888',
        address: '42 Market Lane',
        city: 'Austin',
        postalCode: '78701',
      },
      items: [{ productId: shoesProduct.id, quantity: 1 }],
      paymentMethod: 'upi',
    },
  };
  let checkoutValidated = false;
  validate(checkoutSchema)(mockCheckoutReq, {}, () => {
    checkoutValidated = true;
  });
  assert(checkoutValidated, 'Zod checkoutSchema validates checkout payload');

  // OrderController.checkout orchestration
  const orderController = new OrderController({ orderService, paymentService });
  let controllerStatus = 0;
  let controllerJson = null;
  await orderController.checkout(
    mockCheckoutReq,
    {
      status(code) {
        controllerStatus = code;
        return {
          json(payload) {
            controllerJson = payload;
          },
        };
      },
    },
    (err) => {
      throw err;
    }
  );
  assert(
    controllerStatus === 201 &&
      controllerJson?.success === true &&
      controllerJson?.data?.paymentInfo?.transactionId?.startsWith('TXN_UPI_'),
    'OrderController.checkout orchestrates validation, payment, and multi-vendor order creation (201)'
  );

  // 11. Vendor Order Management Controller & RBAC Validation (Week 4 Day 4)
  console.log('\n[11] Vendor Order Management Controller (Week 4 Day 4):');
  let fulfillmentValid = false;
  validate(updateFulfillmentSchema)(
    { body: { status: ORDER_STATUS.SHIPPED, trackingNumber: 'TRK-DAY4-100' } },
    {},
    () => {
      fulfillmentValid = true;
    }
  );
  assert(fulfillmentValid, 'Zod updateFulfillmentSchema validates vendor fulfillment payload');

  let vendorListJson = null;
  await orderController.getVendorOrders(
    { user: { id: 'vendor-1' } },
    {
      status() {
        return {
          json(p) {
            vendorListJson = p;
          },
        };
      },
    },
    (err) => {
      throw err;
    }
  );
  assert(
    vendorListJson?.success === true &&
      vendorListJson?.count >= 1 &&
      vendorListJson?.data.every((o) => o.subOrder.vendorId === 'vendor-1'),
    'OrderController.getVendorOrders returns isolated sub-orders for authenticated vendor'
  );

  let vendorPatchJson = null;
  await orderController.updateVendorFulfillment(
    {
      user: { id: 'vendor-1' },
      params: { id: controllerJson.data.id },
      body: { status: ORDER_STATUS.SHIPPED, trackingNumber: 'TRK-DAY4-100' },
    },
    {
      status() {
        return {
          json(p) {
            vendorPatchJson = p;
          },
        };
      },
    },
    (err) => {
      throw err;
    }
  );
  assert(
    vendorPatchJson?.success === true &&
      vendorPatchJson?.data?.subOrder?.status === ORDER_STATUS.SHIPPED &&
      vendorPatchJson?.data?.subOrder?.trackingNumber === 'TRK-DAY4-100',
    'OrderController.updateVendorFulfillment transitions sub-order to SHIPPED with tracking number'
  );

  console.log('\n' + '='.repeat(65));
  console.log(`SUMMARY: ${passed}/${total} checks passed successfully.`);
  console.log('='.repeat(65));
}

runVerification().catch((err) => {
  console.error('Verification failed with error:', err);
  process.exit(1);
});
