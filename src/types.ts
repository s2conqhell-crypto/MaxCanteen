export type Role = 'admin' | 'employee' | 'vendor';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  created_at: string;
}

export interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  category: 'breakfast' | 'lunch' | 'snacks';
  image_url?: string;
  is_available: boolean;
  stock: number;
}

export interface Order {
  id: number;
  user_id: number;
  user_name?: string;
  total_amount: number;
  status: 'pending' | 'paid' | 'completed' | 'cancelled';
  payment_id?: string;
  qr_code?: string;
  created_at: string;
  items?: Array<{
    id: number;
    order_id: number;
    menu_item_id: number;
    quantity: number;
    price: number;
    name: string;
  }>;
}

export interface OrderItem {
  id: number;
  order_id: number;
  menu_item_id: number;
  quantity: number;
  price: number;
}
