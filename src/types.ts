export type Language = 'en' | 'bn';

export type SortOption = 'featured' | 'low' | 'high' | 'under2000';

export type PaymentMethod = 'cod' | 'bkash' | 'card';

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export type UserRole = 'super_admin' | 'manager' | 'editor' | 'customer';

export type PermissionKey =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'orders'
  | 'reviews'
  | 'settings'
  | 'users'
  | 'access';

export type RolePermissionsMap = Record<UserRole, PermissionKey[]>;

export interface ProductLocale {
  name: string;
  catLabel: string;
  short: string;
  details: string;
  material: string;
}

export interface Product {
  id: string;
  category: string;
  price: number;
  image: string;
  inStock: boolean;
  active: boolean;
  featured: boolean;
  en: ProductLocale;
  bn: ProductLocale;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryRecord {
  id: string;
  image: string;
  en: {
    name: string;
    chipLabel: string;
  };
  bn: {
    name: string;
    chipLabel: string;
  };
  order: number;
}

export interface StoreSettings {
  brandName: string;
  brandNameBn: string;
  announcementEnabled: boolean;
  announcementEn: string;
  announcementBn: string;
  heroImage: string;
  heroEyebrowEn: string;
  heroEyebrowBn: string;
  heroTitleEn: string;
  heroTitleBn: string;
  heroSubtitleEn: string;
  heroSubtitleBn: string;
  heroCtaEn: string;
  heroCtaBn: string;
  heroSecondaryEn: string;
  heroSecondaryBn: string;
  deliveryCharge: number;
  showroomHoursEn: string;
  showroomHoursBn: string;
  contactEmail: string;
  contactPhone: string;
  footerDescEn: string;
  footerDescBn: string;
}

export interface CartItem {
  id: string;
  qty: number;
}

export interface OrderItem {
  id: string;
  nameEn: string;
  nameBn: string;
  price: number;
  qty: number;
}

export interface OrderRecord {
  orderNumber: string;
  userId?: string | null;
  customerName: string;
  phone: string;
  address: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  delivery: number;
  total: number;
  createdAt: string;
  updatedAt?: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface AuthSession {
  user: PublicUser;
  permissions: PermissionKey[];
}

export interface ReviewRecord {
  id: string;
  productId: string;
  productNameEn?: string;
  productNameBn?: string;
  authorName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export interface ReviewStats {
  average: number;
  count: number;
}

export interface StorePayload {
  settings: StoreSettings;
  categories: CategoryRecord[];
  products: Product[];
  reviewStats?: Record<string, ReviewStats>;
}

export interface AdminOverview {
  totalRevenue: number;
  pendingOrders: number;
  totalOrders: number;
  activeProducts: number;
  totalProducts: number;
  outOfStockProducts: number;
  totalCategories: number;
  totalUsers: number;
  totalReviews: number;
  statusCounts: Record<OrderStatus, number>;
  recentOrders: OrderRecord[];
}
