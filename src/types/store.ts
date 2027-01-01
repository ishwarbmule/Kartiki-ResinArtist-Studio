export type CategoryGroup = 'Finished Products' | 'Raw Materials' | string;

export interface CategoryGroupItem {
  id: string;
  name: string;
  slug: string;
  subtitle?: string;
  description: string;
  image: string;
}

export type OrderStatus =
  | 'New'
  | 'Confirmed'
  | 'Paid'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type ProductStatus = 'Active' | 'Hidden' | 'Out of Stock';

export type CloudinaryFolder =
  | 'products'
  | 'categories'
  | 'offers'
  | 'instagram'
  | 'branding';

export interface Category {
  id: string;
  name: string;
  slug: string;
  group: CategoryGroup;
  description: string;
  image: string;
}

export interface ProductSpecs {
  dimensions: string;
  weight: string;
  material: string;
  color: string;
  finish: string;
  cureTime?: string;
}

export interface ProductVariant {
  id: string;
  label: string;
  optionType?: 'Weight' | 'Size' | 'Dimension' | 'Pack' | string;
  price: number;
  compareAtPrice?: number;
  sku?: string;
  weight?: string;
  dimensions?: string;
  inStock?: boolean;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  categoryId: string;
  categoryName: string;
  group: CategoryGroup;
  subCategory: string;
  price: number;
  compareAtPrice?: number;
  variants?: ProductVariant[];
  description: string;
  highlights: string[];
  specs: ProductSpecs;
  images: string[];
  inStock: boolean;
  status: ProductStatus;
  featured: boolean;
  customizable: boolean;
  dispatchNote: string;
  createdAt: string;
}

export interface BagItem {
  productId: string;
  variantId?: string;
  variantLabel?: string;
  name: string;
  slug: string;
  price: number;
  quantity: number;
  image: string;
  customNote?: string;
}

export interface OrderItem {
  productId: string;
  variantId?: string;
  variantLabel?: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  customNote?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  shippingAddress?: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  deviceType: 'Mobile' | 'Desktop';
  whatsappMessage: string;
  internalNotes: string;
}

export interface PlacedOrderResponse extends Order {
  receiptEmailStatus?: 'sent' | 'failed' | 'logged' | 'missing';
  receiptEmailError?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  status: 'Active' | 'Blocked';
  notes: string;
  createdAt: string;
  lastOrderAt?: string;
}

export interface OfferBanner {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  linkUrl: string;
  active: boolean;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface InstagramPost {
  id: string;
  mediaType: 'image' | 'video';
  caption: string;
  image: string;
  videoUrl?: string;
  likes: string;
  url: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  phone: string;
  email?: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface StockNotification {
  id: string;
  productId: string;
  productName: string;
  contact: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  timestamp: string;
}

export interface EmailLog {
  id: string;
  to: string;
  subject: string;
  type:
    | 'welcome'
    | 'otp-login'
    | 'password-reset'
    | 'password-changed'
    | 'order-confirmation'
    | 'order-status'
    | 'payment-pdf'
    | 'contact-inquiry'
    | 'restock-alert'
    | 'custom-admin';
  status: 'sent' | 'logged' | 'failed';
  previewText: string;
  errorMessage?: string;
  createdAt: string;
}

export interface SiteContent {
  brandName: string;
  tagline: string;
  announcementText: string;
  logoUrl: string;
  whatsappNumber: string;
  displayPhone: string;
  email: string;
  upiId?: string;
  upiPayeeName?: string;
  address: string;
  businessHours: string;
  instagramHandle: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaText: string;
  heroImage: string;
  finishedCategoryImage: string;
  finishedCategoryTitle: string;
  finishedCategoryDesc: string;
  rawCategoryImage: string;
  rawCategoryTitle: string;
  rawCategoryDesc: string;
  workshopTitle: string;
  workshopSubtitle: string;
  workshopDescription: string;
  workshopImage: string;
  aboutTitle: string;
  aboutLead: string;
  aboutStory: string;
  aboutMission: string;
  aboutArtistImage: string;
  aboutStudioImages: string[];
  contactHeading: string;
  contactIntro: string;
  mapEmbedUrl: string;
  privacyPolicy: string;
  refundPolicy: string;
  termsConditions: string;
  faqs: FaqItem[];
  instagramPosts: InstagramPost[];
  offerBanners: OfferBanner[];
}
