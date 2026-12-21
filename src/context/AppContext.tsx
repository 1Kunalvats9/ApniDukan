'use client'
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { nextReceipt, readReceiptSettings, receiptKey, receiptNumber, type ReceiptSettings } from '../lib/receipt';
import { loadRegister, saveProducts, saveExpenses, saveLiabilities, saveCheckout } from '../utils/storage';
import { generateEAN13 } from '../utils/barcodeGenerator';

import type { Product, Cart, Customer, Sale, LedgerEntry } from '../lib/backup/types';
const AppContext = createContext<ReturnType<typeof useRegister>['value'] | undefined>(undefined);

function useRegister() {
  const [products, setProducts] = useState<Product[]>([]);
  const [carts, setCarts] = useState<Cart[]>([
    {
      id: 'cart-1',
      name: 'Cart 1',
      items: [],
      customerPhone: '',
      createdAt: new Date().toISOString(),
      isActive: true
    }
  ]);
  const [activeCartId, setActiveCartId] = useState('cart-1');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<LedgerEntry[]>([]);
  const [liabilities, setLiabilities] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(Date.now());
  const [isEditingQuantity, setIsEditingQuantity] = useState(false);

  // Helper functions for multi-cart system
  const getActiveCart = useCallback(() => {
    return carts.find(cart => cart.id === activeCartId) || carts[0];
  }, [carts, activeCartId]);

  const getActiveCartItems = useCallback(() => {
    const activeCart = getActiveCart();
    return activeCart ? activeCart.items : [];
  }, [getActiveCart]);

  const createNewCart = useCallback(() => {
    const newCartId = `cart-${Date.now()}`;
    const newCart: Cart = {
      id: newCartId,
      name: 'Cart ' + (1 + Math.max(0,...carts.map(cart=>Number(cart.name.replace('Cart ','')) || 0))),
      items: [],
      customerPhone: '',
      createdAt: new Date().toISOString(),
      isActive: false
    };
    
    setCarts(prevCarts => [...prevCarts, newCart]);
    return newCartId;
  }, [carts]);

  const deleteCart = useCallback((cartId: string) => {
    if (carts.length <= 1) {
      throw new Error('Cannot delete the last cart. At least one cart must remain.');
    }
    
    setCarts(prevCarts => {
      const filteredCarts = prevCarts.filter(cart => cart.id !== cartId);
      
      // If we're deleting the active cart, switch to the first available cart
      if (cartId === activeCartId) {
        setActiveCartId(filteredCarts[0].id);
      }
      
      return filteredCarts;
    });
  }, [carts.length, activeCartId]);

  const switchCart = useCallback((cartId: string) => {
    setActiveCartId(cartId);
    setCarts(prevCarts => 
      prevCarts.map(cart => ({
        ...cart,
        isActive: cart.id === cartId
      }))
    );
  }, []);

  const updateCartCustomer = useCallback((cartId: string, customerPhone: string) => {
    setCarts(prevCarts => 
      prevCarts.map(cart => 
        cart.id === cartId 
          ? { ...cart, customerPhone }
          : cart
      )
    );
  }, []);

  // Tab-scoped drafts never enter the original inventory database. A receipt
  // or register change invalidates a stale draft from a previous page load.
  const [draftKey, setDraftKey] = useState('');
  const [counter, setCounter] = useState(0);
  const [receiptSettings, setReceiptSettings] = useState(readReceiptSettings);
  const [settingsKey] = useState(receiptKey);
  const issued = useMemo(() => new Set(sales.map(receiptNumber)), [sales]);
  const upcoming = nextReceipt(receiptSettings, counter);
  useEffect(() => {
    const refresh = (e: StorageEvent) => {
      if (e.key === settingsKey) setReceiptSettings(readReceiptSettings());
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [settingsKey]);
  const saveReceiptSettings = useCallback((settings: ReceiptSettings) => {
    if (settingsKey !== receiptKey()) throw new Error('Shop changed. Reload before saving.');
    if (issued.has(nextReceipt(settings,counter).number)) throw new Error('That number is already in use. Choose another prefix or starting number.');
    localStorage.setItem(settingsKey, JSON.stringify(settings));
    setReceiptSettings(settings);
  }, [settingsKey, issued, counter]);
  const [loadError, setLoadError] = useState('');
  const refreshData = useCallback(async (restoreCarts = false, initial = false, committed?: Awaited<ReturnType<typeof loadRegister>>) => {
    try {
      const data = committed ?? await loadRegister();
      // Defaults are applied in memory. Loading an existing shop is read-only.
      setProducts(data.products.map((product, index) => ({
        costPrice: 0, hsnSacCode: '', ...product,
        id: product.id || product._id || `legacy-product-${index}`,
        unit: product.unit || 'pc',
      })));
      setCustomers(data.customers);
      setSales(data.sales);
      setExpenses(data.expenses);
      setLiabilities(data.liabilities);
      setCounter(data.counter);
      const key = 'ad:carts:' + data.owner + ':' + data.workspace;
      setDraftKey(key);
      let draft: Cart[] = [];
      if (initial) {
        try {
          const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
          if (saved?.counter === data.counter && Array.isArray(saved.carts) &&
            saved.carts.every((cart: Cart) => typeof cart?.id === 'string' && Array.isArray(cart.items))) draft = saved.carts;
        } catch { /* Draft storage may be unavailable in private browsing. */ }
      }
      if (restoreCarts || draft.length) {
        const incoming = restoreCarts ? data.carts : draft;
        const restored = incoming.length ? incoming : [{
          id: 'cart-1', name: 'Cart 1', items: [], customerPhone: '', isActive: true,
        }];
        setCarts(restored);
        setActiveCartId((restored.find(cart => cart.isActive) || restored[0]).id);
      }
      setLastUpdate(Date.now());
      setLoadError('');
    } catch (error) {
      setLoadError(error.message || 'Storage unavailable.');
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData(false, true).catch(() => {}); // loadError blocks edits against an empty register
  }, [refreshData]);

  useEffect(() => {
    if (loading || loadError || !draftKey) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ counter, carts }));
    } catch {
      if (!carts.some(cart => cart.items.length)) return;
      const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
      window.addEventListener('beforeunload', warn);
      return () => window.removeEventListener('beforeunload', warn);
    }
  }, [carts, counter, draftKey, loading, loadError]);

  const addProduct = useCallback(async (productData: Product) => {
    const timestamp = new Date().toISOString();
    const newProduct = {
      id: uuidv4(),
      ...productData,
      barcode: productData.barcode || generateEAN13(),
      unit: productData.unit || 'pc',
      costPrice: productData.costPrice || 0,
      hsnSacCode: productData.hsnSacCode || '',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const updatedProducts = [...products, newProduct];
    await refreshData(false, false, await saveProducts(updatedProducts));
    return newProduct;
  }, [products, refreshData]);

  const updateProduct = useCallback(async (updatedProduct: Product) => {
    const updatedProducts = products.map(p =>
        p.id === updatedProduct.id
            ? { ...p, ...updatedProduct, updatedAt: new Date().toISOString() }
            : p
    );
    await refreshData(false, false, await saveProducts(updatedProducts));
  }, [products, refreshData]);

  const deleteProduct = useCallback(async (id: string) => {
    const updatedProducts = products.filter(p => p.id !== id);
    await refreshData(false, false, await saveProducts(updatedProducts));
  }, [products, refreshData]);

  // Build the lookup tables once per inventory change, never per keypress.
  const catalog = useMemo(() => {
    const barcodes = new Map<string, Product>();
    const codes = new Map<string, Product>();
    const byId = new Map<string, Product>();
    const rows = products.map(product => {
      const barcode = String(product.barcode ?? '');
      const code = String(product.hsnSacCode ?? '');
      if (barcode && !barcodes.has(barcode)) barcodes.set(barcode,product);
      if (code && !codes.has(code)) codes.set(code,product);
      byId.set(product.id,product);
      return { product, text: [product.name, barcode, code].join(' ').toLowerCase() };
    });
    return { barcodes, codes, byId, rows };
  }, [products]);

  const getProductByBarcode = useCallback((barcode: string) => catalog.barcodes.get(barcode), [catalog]);
  const getProductByHsnSacCode = useCallback((code: string) => catalog.codes.get(code), [catalog]);
  const searchProducts = useCallback((query: string, limit = Infinity) => {
    const term = query.trim().toLowerCase();
    const matches: Product[] = [];
    const exact = catalog.barcodes.get(term);
    if (exact) matches.push(exact);
    for (const row of catalog.rows) {
      if (matches.length >= limit) break;
      if (row.product !== exact && row.text.includes(term)) matches.push(row.product);
    }
    return matches;
  }, [catalog]);

  const addToCart = useCallback((productToAdd: Product, quantity = 1, unit: string | null = null) => {
    setCarts(prevCarts => 
      prevCarts.map(cart => {
        if (cart.id === activeCartId) {
          const effectiveUnit = unit || productToAdd.unit || 'pc';
          const existingItemIndex = cart.items.findIndex(item =>
              item.id === productToAdd.id && item.unit === effectiveUnit
          );
          
          if (existingItemIndex > -1) {
            const updatedItems = [...cart.items];
            updatedItems[existingItemIndex] = {
              ...updatedItems[existingItemIndex],
              cartQuantity: updatedItems[existingItemIndex].cartQuantity + quantity
            };
            return { ...cart, items: updatedItems };
          } else {
            return {
              ...cart,
              items: [...cart.items, {
                ...productToAdd,
                cartQuantity: quantity,
                unit: effectiveUnit,
                costPrice: productToAdd.costPrice || 0
              }]
            };
          }
        }
        return cart;
      })
    );
  }, [activeCartId]);

  const updateCartItem = useCallback((id: string, quantity: number, unit: string | null = null) => {
    setCarts(prevCarts => 
      prevCarts.map(cart => {
        if (cart.id === activeCartId) {
          const updatedItems = cart.items
            .map(item =>
                item.id === id ? {
                  ...item,
                  cartQuantity: quantity,
                  unit: unit || item.unit
                } : item
            )
            .filter(item => item.cartQuantity > 0);
          return { ...cart, items: updatedItems };
        }
        return cart;
      })
    );
  }, [activeCartId]);

  const removeFromCart = useCallback((id: string) => {
    setCarts(prevCarts => 
      prevCarts.map(cart => {
        if (cart.id === activeCartId) {
          return {
            ...cart,
            items: cart.items.filter(item => item.id !== id)
          };
        }
        return cart;
      })
    );
  }, [activeCartId]);

  const clearCart = useCallback(() => {
    setCarts(prevCarts => 
      prevCarts.map(cart => {
        if (cart.id === activeCartId) {
          return { ...cart, items: [] };
        }
        return cart;
      })
    );
  }, [activeCartId]);

  const checkout = useCallback(async (customerPhone: string, cartId: string | null = null) => {
    const targetCartId = cartId || activeCartId;
    const targetCart = carts.find(cart => cart.id === targetCartId);
    
    if (!targetCart || targetCart.items.length === 0) return;
    
    const { sequence: billNumber, number } = nextReceipt(receiptSettings, counter);
    if (!Number.isSafeInteger(billNumber) || issued.has(number)) {
      throw new Error('Check the next number in Receipt design before finishing this sale.');
    }
    const currentCustomers = [...customers];
    let customer = currentCustomers.find(c => c.phoneNumber === customerPhone);
    if (!customer) {
      customer = { id: uuidv4(), phoneNumber: customerPhone, createdAt: new Date().toISOString() };
      currentCustomers.push(customer);
    }
    const customerId = customer.id;
    const deductions = new Map();
    for (const item of targetCart.items) {
      const qty = Number(item.cartQuantity);
      if (!Number.isFinite(qty) || qty <= 0) throw new Error('Check the quantity before checkout.');
      deductions.set(item.id, (deductions.get(item.id) || 0) + qty);
    }
    const updatedProducts = products.map(product => {
      if (!deductions.has(product.id)) return product;
      const remaining = product.quantity - deductions.get(product.id);
      if (!Number.isFinite(remaining) || remaining < -1e-9) throw new Error('Check stock for ' + product.name + '.');
      deductions.delete(product.id);
      return { ...product, quantity: Math.max(0, remaining), updatedAt: new Date().toISOString() };
    });
    if (deductions.size) throw new Error('An item is missing from inventory. Review the cart.');

    const newSale = {
      id: uuidv4(),
      billNumber, receiptNumber: number,
      customerId: customerId,
      customerPhone,
      items: targetCart.items.map(item => ({...item})),
      total: targetCart.items.reduce((acc, item) => acc + (item.discountedPrice * item.cartQuantity), 0),
      date: new Date().toISOString(),
    };
    
    if (!Number.isFinite(newSale.total)) throw new Error('Check item prices before checkout.');
    const committed = await saveCheckout(updatedProducts, currentCustomers, [...sales, newSale], billNumber);

    // Clear the specific cart after successful checkout
    setCarts(prevCarts => 
      prevCarts.map(cart => 
        cart.id === targetCartId 
          ? { ...cart, items: [], customerPhone: '' }
          : cart
      )
    );
    
    await refreshData(false, false, committed);
    
    return newSale;
  }, [carts, activeCartId, products, customers, sales, counter, refreshData, receiptSettings, issued]);

  const addExpense = useCallback(async (expenseData: Omit<LedgerEntry,'id'|'date'>) => {
    const updatedExpenses = [...expenses, { id: uuidv4(), ...expenseData, date: new Date().toISOString() }];
    await refreshData(false, false, await saveExpenses(updatedExpenses));
  }, [expenses, refreshData]);

  const addLiability = useCallback(async (liabilityData: Omit<LedgerEntry,'id'|'date'>) => {
    const updatedLiabilities = [...liabilities, { id: uuidv4(), ...liabilityData, date: new Date().toISOString() }];
    await refreshData(false, false, await saveLiabilities(updatedLiabilities));
  }, [liabilities, refreshData]);

  const today = new Date().toDateString();
  const { accounting, totalRevenue, inventoryWorth, todaysIncome } = useMemo(() => {
    const costOfGoodsSold = sales.reduce((totalCost, sale) => totalCost + sale.items.reduce((itemCost, saleItem) => itemCost + ((saleItem.costPrice || 0) * saleItem.cartQuantity), 0), 0);
    const totalRevenue = sales.reduce((acc, s) => acc + s.total, 0);
    const grossProfit = totalRevenue - costOfGoodsSold;
    const totalOperatingExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = grossProfit - totalOperatingExpenses;
    const inventoryAsset = products.reduce((acc, p) => acc + ((p.costPrice || 0) * p.quantity), 0);
    const cashAsset = totalRevenue - totalOperatingExpenses;
    const totalAssets = inventoryAsset + cashAsset;
    const totalLiabilities = liabilities.reduce((acc, l) => acc + l.amount, 0);
    const retainedEarnings = netProfit;
    const totalEquity = totalAssets - totalLiabilities;
    const accounting = {
      profitAndLoss: { totalRevenue, costOfGoodsSold, grossProfit, totalOperatingExpenses, netProfit },
      balanceSheet: {
        assets: { inventory: inventoryAsset, cash: cashAsset, total: totalAssets },
        liabilities: { total: totalLiabilities },
        equity: { retainedEarnings, total: totalEquity },
      },
    };
    
    const inventoryWorth = products.reduce((sum,p) => sum + p.discountedPrice * p.quantity,0);
    const todaysIncome = sales.reduce((sum,sale) =>
      new Date(sale.date).toDateString() === today ? sum + sale.total : sum,0);
    return { accounting, totalRevenue, inventoryWorth, todaysIncome };
  }, [sales,products,expenses,liabilities,today]);
  const activeCartItems = getActiveCartItems();
  const analytics = {
    totalProducts: products.length,
    inventoryWorth, totalSales: totalRevenue, totalCheckouts: sales.length, todaysIncome,
    activeCartItems: activeCartItems.length,
    activeCartTotal: activeCartItems.reduce((acc, item) => acc + (item.discountedPrice * item.cartQuantity), 0),
  };

  const value = {
    products, carts, activeCartId, customers, sales, expenses, liabilities, analytics, accounting,
    lastUpdate, loading, receiptSettings, saveReceiptSettings, nextBill: upcoming.number,
    isEditingQuantity, setIsEditingQuantity,
    addProduct, updateProduct, deleteProduct, getProductByBarcode, getProductByHsnSacCode,
    productsById: catalog.byId, searchProducts, addToCart, updateCartItem, removeFromCart, clearCart, checkout,
    refreshData, addExpense, addLiability, counter,
    getActiveCart, getActiveCartItems, createNewCart, deleteCart, switchCart, updateCartCustomer,
  };

  return { value, loadError, loading, refreshData };
}

export function AppProvider({ children }: React.PropsWithChildren) {
  const { value, loadError, loading, refreshData } = useRegister();
  if (loadError) return (
    <main role="alert" className="p-8 max-w-xl mx-auto">
      <h1 className="text-2xl">Couldn’t open this register</h1>
      <p className="my-4">{loadError} Keep this browser’s site data intact. Close other tabs and retry.</p>
      <button className="btn btn-primary" onClick={() => refreshData().catch(() => {})}>Retry</button>
    </main>
  );
  if (loading) return <p role="status" className="p-8">Opening your register…</p>;
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) { throw new Error('useAppContext must be used within an AppProvider'); }
  return context;
};