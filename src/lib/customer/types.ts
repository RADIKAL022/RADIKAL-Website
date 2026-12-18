export interface CustomerProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  emailVerified: boolean;
  marketingOptIn: boolean;
  createdAt: string;
}

export interface CustomerOrderItem {
  productId: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
}

export interface CustomerOrder {
  id: string;
  status: 'demo_unpaid';
  currency: 'USD';
  subtotalMinor: number;
  shippingMinor: number | null;
  taxMinor: number | null;
  totalMinor: number | null;
  contactEmail: string;
  customerName: string;
  shippingAddress: string;
  shippingCity: string;
  shippingRegion: string;
  shippingPostalCode: string;
  shippingCountry: string;
  createdAt: string;
  items: CustomerOrderItem[];
  /** Absent until the buyer is sent to PayPal. */
  payment?: {
    status: 'created' | 'pending' | 'paid' | 'failed' | 'refunded';
    test: boolean;
    shippingMinor: number;
    taxMinor: number;
    amountMinor: number;
  };
}
