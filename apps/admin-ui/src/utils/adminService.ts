import type { AxiosError } from 'axios';
import axiosInstance from '@/utils/axiosInstance';
import type {
  AdminRecord,
  AdminResource,
  BannerRecord,
  CustomizationData,
  DashboardStats,
  PageResult,
  ResourceQuery,
  ResourceRecord,
} from '@/types/admin';

type ApiRecord = Record<string, unknown>;
type ApiPage = {
  data?: unknown;
  orders?: unknown;
  admins?: unknown;
  meta?: { total?: number };
};

const resourceRoutes: Record<AdminResource, string> = {
  payments: '/order/api/get-admin-orders',
  orders: '/order/api/get-admin-orders',
  products: '/admin/api/get-all-products',
  events: '/admin/api/get-all-events',
  users: '/admin/api/get-all-users',
  sellers: '/admin/api/get-all-sellers',
  admins: '/admin/api/get-all-admins',
};

const stringValue = (value: unknown, fallback = '') =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
const numberValue = (value: unknown, fallback = 0) =>
  typeof value === 'number' ? value : fallback;
const objectValue = (value: unknown): ApiRecord =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as ApiRecord)
    : {};

const mapApiRecord = (resource: AdminResource, value: unknown): ResourceRecord => {
  const row = objectValue(value);
  const id = stringValue(row.id, 'unknown');
  if (resource === 'payments') {
    return {
      id, orderId: id, paymentIntentId: stringValue(row.paymentIntentId), user: stringValue(objectValue(row.user).name, 'Customer'),
      amount: numberValue(row.totalAmount), method: 'Stripe card',
      status: stringValue(row.status, 'Paid'),
      date: stringValue(row.createdAt),
    };
  }
  if (resource === 'orders') {
    const fulfillments = Array.isArray(row.fulfillments) ? row.fulfillments : [];
    const sellerName = objectValue(objectValue(fulfillments[0]).shop).name;
    return {
      id,
      customer: stringValue(objectValue(row.user).name, 'Customer'),
      seller: stringValue(sellerName, 'Multiple sellers'),
      items: Array.isArray(row.items) ? row.items.length : 0,
      total: numberValue(row.totalAmount),
      status: stringValue(row.status, 'Paid'),
      date: stringValue(row.createdAt),
    };
  }
  if (resource === 'products') {
    const images = Array.isArray(row.images) ? row.images : [];
    return {
      id,
      image: stringValue(objectValue(images[0]).url),
      name: stringValue(row.title, 'Untitled product'),
      seller: stringValue(objectValue(row.Shop).name, 'Seller'),
      category: stringValue(row.category, 'Uncategorized'),
      price: numberValue(row.sale_price),
      stock: numberValue(row.stock),
      status: stringValue(row.status, 'Active'),
    };
  }
  if (resource === 'events') {
    const start = stringValue(row.starting_date);
    const end = stringValue(row.ending_date);
    const isPast = end && Date.parse(end) < Date.now();
    const isLive = start && Date.parse(start) <= Date.now() && !isPast;
    return {
      id,
      name: stringValue(row.title, 'Untitled event'),
      seller: stringValue(objectValue(row.Shop).name, 'Seller'),
      start,
      end,
      status: row.status === 'Pending' ? 'Pending' : isPast ? 'Ended' : isLive ? 'Live' : 'Upcoming',
    };
  }
  if (resource === 'users') {
    return {
      id,
      name: stringValue(row.name, 'User'),
      email: stringValue(row.email),
      role: stringValue(row.role, 'Customer'),
      joined: stringValue(row.createdAt),
      status: stringValue(row.accountState, 'Active'),
    };
  }
  if (resource === 'sellers') {
    const shop = objectValue(row.shop);
    const products = Array.isArray(shop.products) ? shop.products : [];
    return {
      id,
      shopName: stringValue(shop.name, 'Shop not set up'),
      owner: stringValue(row.name, 'Seller'),
      email: stringValue(row.email),
      productCount: products.length,
      status: stringValue(row.accountState, 'Approved'),
    };
  }
  return {
    id,
    name: stringValue(row.name, 'Admin'),
    email: stringValue(row.email),
    role: stringValue(row.role, 'Admin'),
    created: stringValue(row.createdAt),
    status: stringValue(row.accountState, 'Active'),
  };
};

const hasMissingEndpoint = (error: unknown) =>
  (error as AxiosError | undefined)?.response?.status === 404;

export async function getResourcePage<T extends ResourceRecord>(
  resource: AdminResource,
  query: ResourceQuery,
): Promise<PageResult<T>> {
  const endpoint = resourceRoutes[resource];
  try {
    const response = await axiosInstance.get<ApiPage>(endpoint, {
      params: {
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        sortBy: resource === 'payments' && query.sortBy === 'amount' ? 'total' : query.sortBy,
        sortDirection: query.sortDirection,
        ...query.filters,
      },
      requireAuth: true,
    });
    const payload = response.data;
    const sourceRows = payload.data ?? payload.orders ?? payload.admins ?? [];
    const rows = Array.isArray(sourceRows)
      ? sourceRows.map((row) => mapApiRecord(resource, row) as T) : [];
    return {
      data: rows,
      total: numberValue(payload.meta?.total, rows.length),
      page: query.page,
      pageSize: query.pageSize,
      source: 'api',
    };
  } catch (error) {
    if (hasMissingEndpoint(error)) throw new Error('Marketplace API unavailable');
    throw error;
  }
}

export async function getAdminSession() {
  const response = await axiosInstance.get<{ admin: { id: string; name: string; email: string } }>(
    '/admin/api/admin-session',
    { requireAuth: true },
  );
  return response.data.admin;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const response = await axiosInstance.get<DashboardStats>(
    '/admin/api/dashboard-stats', { requireAuth: true },
  );
  return response.data;
}

export async function saveRecord(
  resource: AdminResource,
  id: string,
  updates: Partial<ResourceRecord>,
) {
  if (resource === 'orders' || resource === 'payments') {
    if (updates.status !== 'Refunded') throw new Error('Invalid refund action');
    const result = await axiosInstance.post<{ status: string }>(
      '/order/api/admin/orders/' + id + '/refund', { confirmOrderId: id }, { requireAuth: true }
    );
    return result.data.status;
  }
  await axiosInstance.patch('/admin/api/records/' + resource + '/' + id, updates, { requireAuth: true });
  return undefined;
}

export async function deleteRecord(resource: AdminResource, id: string) {
  await axiosInstance.delete('/admin/api/records/' + resource + '/' + id, { requireAuth: true });
}

export async function createAdmin(name: string, email: string) {
  const response = await axiosInstance.put<{ admin?: ApiRecord }>(
    '/admin/api/add-new-admin',
    { email },
    { requireAuth: true },
  );
  return mapApiRecord('admins', response.data.admin ?? { name, email, role: 'admin' }) as AdminRecord;
}

export async function getCustomizations(): Promise<CustomizationData> {
  const response = await axiosInstance.get<CustomizationData>('/admin/api/get-all', { requireAuth: true });
  return response.data;
}

export async function saveCustomizations(data: CustomizationData) {
  await axiosInstance.put('/admin/api/customizations', data, { requireAuth: true });
}

export function newBanner(title: string, image: string): BannerRecord {
  return { id: `banner-${Date.now()}`, title, image };
}
