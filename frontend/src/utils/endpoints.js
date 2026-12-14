export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    REGISTER_CUSTOMER: '/auth/register-customer',
    PROFILE: '/auth/profile',
  },
  PUBLIC: {
    CATALOG: '/public/catalog',
  },
  SETTINGS: {
    BASE: '/settings',
  },
  USERS: {
    LIST: '/users',
    DETAIL: (id) => `/users/${id}`,
  },
  DASHBOARD: '/dashboard',
  STORES: {
    LIST: '/stores',
    DETAIL: (id) => `/stores/${id}`,
    BY_BARCODE: (barcode) => `/stores/barcode/${encodeURIComponent(barcode)}`,
    VISIT: (id) => `/stores/${id}/visit`,
    RFM: '/stores/rfm',
  },
  WILAYAH: {
    PROVINCES: '/wilayah/provinces',
    REGENCIES: (provinceCode) => `/wilayah/regencies/${provinceCode}`,
    DISTRICTS: (regencyCode) => `/wilayah/districts/${regencyCode}`,
    VILLAGES: (districtCode) => `/wilayah/villages/${districtCode}`,
  },
  CATEGORIES: {
    LIST: '/categories',
    DETAIL: (id) => `/categories/${id}`,
  },
  PRODUCTS: {
    LIST: '/products',
    DETAIL: (id) => `/products/${id}`,
    BY_BARCODE: (barcode) => `/products/barcode/${encodeURIComponent(barcode)}`,
    STOCK_MOVEMENTS: '/stock-movements',
  },
  PROMOTIONS: {
    LIST: '/promotions',
    DETAIL: (id) => `/promotions/${id}`,
  },
  ORDERS: {
    LIST: '/orders',
    DETAIL: (id) => `/orders/${id}`,
    NOTIFICATIONS: '/orders/notifications',
    READ_ALL_NOTIF: '/orders/notifications/read-all',
    STATUS: (id) => `/orders/${id}/status`,
  },
  TRANSACTIONS: {
    LIST: '/transactions',
  },
  RECEIVABLES: {
    LIST: '/receivables',
    DETAIL: (id) => `/receivables/${id}`,
    PAY: '/receivables/pay',
  },
  SUPPLIERS: {
    LIST: '/suppliers',
    DETAIL: (id) => `/suppliers/${id}`,
  },
  PURCHASE_ORDERS: {
    LIST: '/purchase-orders',
    RECEIVE: (id) => `/purchase-orders/${id}/receive`,
  },
  REPORTS: {
    SUMMARY: '/reports/summary',
  },
};
