import type {
  ActivityLog,
  Category,
  CategoryGroupItem,
  ContactMessage,
  Customer,
  EmailLog,
  Order,
  Product,
  SiteContent,
  StockNotification,
} from '../types/store';

export interface StoredCustomer extends Customer {
  passwordHash?: string;
  salt?: string;
}

export interface PasswordResetRecord {
  email: string;
  codeHash: string;
  expiresAt: number;
  role: 'customer' | 'admin' | 'customer-otp';
}

export interface StoreDatabase {
  products: Product[];
  categories: Category[];
  categoryGroups: CategoryGroupItem[];
  orders: Order[];
  customers: StoredCustomer[];
  siteContent: SiteContent;
  messages: ContactMessage[];
  stockNotifications: StockNotification[];
  activityLog: ActivityLog[];
  emailLogs: EmailLog[];
  passwordResets: PasswordResetRecord[];
  adminPasswordHash?: string;
  adminPasswordSalt?: string;
}

export type DbSlice =
  | 'products'
  | 'categories'
  | 'categoryGroups'
  | 'orders'
  | 'customers'
  | 'siteContent'
  | 'messages'
  | 'stockNotifications'
  | 'activityLog'
  | 'emailLogs'
  | 'passwordResets'
  | 'adminAuth';
