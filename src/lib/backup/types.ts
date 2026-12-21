export interface Product {
  id?: string
  _id?: string
  name: string
  quantity: number
  barcode?: string
  unit?: string
  costPrice?: number
  originalPrice?: number
  discountedPrice: number
  hsnSacCode?: string
  createdAt?: string
  updatedAt?: string
}
export interface CartItem extends Product { cartQuantity: number }
export interface Cart {
  id: string
  name: string
  items: CartItem[]
  customerPhone: string
  createdAt?: string
  isActive: boolean
}
export interface Customer { id: string; phoneNumber: string; createdAt?: string }
export interface Sale {
  id: string
  billNumber?: number
  receiptNumber?: string
  date: string
  customerId: string
  customerPhone?: string
  items: CartItem[]
  total: number
}
export interface LedgerEntry { id: string; date: string; amount: number; description: string; category?: string }
export interface RegisterData {
  products: Product[]
  sales: Sale[]
  customers: Customer[]
  parties: Record<string, unknown>[]
  expenses: LedgerEntry[]
  liabilities: LedgerEntry[]
  carts: Cart[]
  counter: number
  legacy?: Record<string, string>
}
export interface ShopRecords { owner: string; parties: unknown[]; bills: unknown[] }
export interface Snapshot {
  version: 2
  owner: string
  createdAt: string
  data: RegisterData
  records?: ShopRecords
}
export interface Envelope { format: string; salt: string; iv: string; ciphertext: string }
export interface SafetyEntry { id: string; createdAt: string; hash: string }
