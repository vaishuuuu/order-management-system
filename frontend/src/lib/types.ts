export type OrderStatus = "PLACED" | "PREPARING" | "COMPLETED";

export interface Item {
  id: string;
  name: string;
  price: number;
}

export interface Order {
  id: string;
  store_id: string;
  items: { item_id: string; qty: number }[];
  total_amount: number;
  status: OrderStatus;
  created_at: string;
}

export interface OrdersPage {
  data: Order[];
  pagination: { page: number; limit: number; total: number; total_pages: number };
}
