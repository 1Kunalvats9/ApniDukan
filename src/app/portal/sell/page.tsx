'use client';
import type { Product, Customer, Sale } from '@/lib/backup/types';


import { printReceipt, receiptNumber } from '@/lib/receipt';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ShoppingBag, ScanBarcode, Phone, X, Check, Receipt, Plus, Search, ArrowDown, ArrowUp, ArrowRight } from 'lucide-react';
import { useAppContext } from '../../../context/AppContext';
import { formatQuantityWithUnit } from '../../../utils/units';
import CartItem from '../../components/ui/CartItem';
import CartSelector from '../../components/ui/CartSelector';
import QuantitySelectorModal from '../../components/ui/QuantitySelectorModal';

import './sell.css';
import Link from 'next/link';

const SellPage = () => {
  const { 
    products, nextBill, searchProducts,
    sales,
    carts,
    activeCartId,
    addToCart,
    clearCart, 
    checkout,
    getProductByBarcode,
    customers,
    createNewCart,
    deleteCart,
    switchCart,
    updateCartCustomer,
    getActiveCart,
    getActiveCartItems
  } = useAppContext();
  
  const [barcodeInput, setBarcodeInput] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [limit,setLimit] = useState(12);
  const searchResults = useMemo(()=>searchProducts(searchQuery,limit + 1),[searchProducts,searchQuery,limit]);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);
  const [scanFeedback, setScanFeedback] = useState('');
 
  const [isEditingQuantity, setIsEditingQuantity] = useState(false);
  const checkoutInProgress = useRef(false);
  const [savingSale, setSavingSale] = useState(false);
  const [receipt, setReceipt] = useState<Sale>();
  const [showQuantitySelector, setShowQuantitySelector] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');
  const [exportError, setExportError] = useState('');
  const [exporting, setExporting] = useState(false);

  const buildMonthlyBuckets = useCallback((startDate: Date, endDate: Date) => {
    const buckets: {label:string; key:string; start:Date; end:Date}[] = [];
    if (!startDate || !endDate) return buckets;
    const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    const last = new Date(endDate.getFullYear(), endDate.getMonth(), 1);

    while (cursor <= last) {
      const bucketStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1, 0, 0, 0, 0);
      const bucketEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59, 999);
      buckets.push({
        label: bucketStart.toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
        key: `${bucketStart.getFullYear()}-${String(bucketStart.getMonth() + 1).padStart(2, '0')}`,
        start: bucketStart,
        end: bucketEnd,
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }

    return buckets;
  }, []);

  const handleExportSales = useCallback(async () => {
    if (!exportStartDate || !exportEndDate) {
      setExportError('Please select both start and end dates.');
      return;
    }

    const start = new Date(exportStartDate);
    const end = new Date(exportEndDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setExportError('Selected dates are invalid.');
      return;
    }

    if (start > end) {
      setExportError('Start date cannot be after end date.');
      return;
    }

    setExportError('');
    setExporting(true);

    try {
      const header = [
        'Date',
        'Bill Number',
        'Customer Reference',
        'Item',
        'Quantity',
        'Unit',
        'Rate',
        'Amount',
      ];
      const rows = [];
      let overallTotal = 0;
      let overallOrders = 0;
      const summaryRows: [string,number,number][] = [];

      const buckets = buildMonthlyBuckets(start, end);

      buckets.forEach((bucket) => {
        const monthSales = (sales || []).filter((sale) => {
          const saleDate = new Date(sale.date);
          if (Number.isNaN(saleDate.getTime())) return false;
          return saleDate >= bucket.start && saleDate <= bucket.end;
        });

        rows.push([`Month`, bucket.label]);
        rows.push(header);

        let monthTotal = 0;

        if (monthSales.length === 0) {
          rows.push(['No sales recorded in this month', '', '', '', '', '', '', '']);
        } else {
          overallOrders += monthSales.length;
          monthSales.forEach((sale) => {
            sale.items.forEach((item) => {
              const unit = item.unit || 'pc';
              const qtyStr = formatQuantityWithUnit(item.cartQuantity, unit);
              const rate = Number(item.discountedPrice) || 0;
              const amount = rate * (Number(item.cartQuantity) || 0);
              monthTotal += amount;
              rows.push([
                new Date(sale.date).toLocaleString('en-IN'),
                receiptNumber(sale),
                sale.customerId || '',
                item.name,
                qtyStr,
                unit,
                rate,
                amount,
              ]);
            });
          });
        }

        rows.push(['Monthly Total', '', '', '', '', '', '', monthTotal]);
        rows.push([]);
        summaryRows.push([bucket.label, monthSales.length, monthTotal]);
        overallTotal += monthTotal;
      });

      rows.push(['Month-wise Summary']);
      rows.push(['Month', 'Total Orders', 'Total Sales Amount (₹)']);
      summaryRows.forEach(([label, orderCount, monthTotal]) => {
        rows.push([label, orderCount, monthTotal]);
      });
      rows.push([]);
      rows.push(['Overall Totals']);
      rows.push(['Total Orders', overallOrders]);
      rows.push(['Total Sales Amount (₹)', overallTotal]);

      const filename = `sales_${exportStartDate}_to_${exportEndDate}.xlsx`;
      const { default: writeExcelFile } = await import('write-excel-file/browser');
      await writeExcelFile(rows, { sheet: 'Sales' }).toFile(filename);

      setShowExportModal(false);
      setExportStartDate('');
      setExportEndDate('');
    } catch (e) {
      console.error('Export failed:', e);
      setExportError('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  }, [buildMonthlyBuckets, exportEndDate, exportStartDate, sales]);

  const barcodeRef = useRef<HTMLInputElement>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout>>(undefined);


    // Get active cart data
  const activeCart = getActiveCart();
  const activeCartItems = getActiveCartItems();
  const cartTotal = activeCartItems.reduce((total, item) => total + (item.discountedPrice * item.cartQuantity), 0);
  const totalSavings = activeCartItems.reduce((total, item) => {
    const itemSavings = ((item.originalPrice ?? item.discountedPrice) - item.discountedPrice) * item.cartQuantity;
    return total + itemSavings;
  }, 0);

  const processBarcode = useCallback((barcode: string) => {
    if (!barcode || barcode.trim().length === 0) {
      setScanFeedback('Invalid barcode. Please scan a valid barcode.');
      return;
    }

    const trimmedBarcode = barcode.trim();
    const product = getProductByBarcode(trimmedBarcode);

    if (product) {
      const existingCartItem = activeCartItems.find(item => item.barcode === trimmedBarcode);
      const currentCartQuantity = existingCartItem ? existingCartItem.cartQuantity : 0;

      if (currentCartQuantity + 1 > product.quantity) {
        setScanFeedback(`Cannot add more ${product.name}. Insufficient stock (${product.quantity} available).`);
      } else {
        // Always add 1 quantity by default, don't auto-show modal
        addToCart(product, 1);
        setScanFeedback(`Added ${product.name} to cart. ${existingCartItem ? 'Quantity increased.' : 'New item added.'}`);
      }
    } else {
      setScanFeedback(`Product with barcode ${trimmedBarcode} not found.`);
    }

    // Clear the barcode input after processing
    setBarcodeInput(''); 
    // Refocus the input field after processing
    if (!window.matchMedia('(pointer: coarse)').matches) barcodeRef.current?.focus({preventScroll:true});
    clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setScanFeedback(''), 2200);
  }, [addToCart, getProductByBarcode, activeCartItems]);

  useEffect(() => () => clearTimeout(feedbackTimer.current), []);
  // A scanner's Enter terminator is immediate. Only scanners without a
  // terminator use the short idle fallback.
  useEffect(() => {
    if (!barcodeInput.trim()) return;
    const timer = setTimeout(() => {
      if (barcodeRef.current && barcodeRef.current === document.activeElement && barcodeRef.current.value === barcodeInput) {
        if (getProductByBarcode(barcodeInput.trim())) processBarcode(barcodeInput);
      }
    }, 140);
    return () => clearTimeout(timer);
  }, [barcodeInput, getProductByBarcode, processBarcode]);

  useEffect(() => {
    const currentBarcodeInput = barcodeRef.current;
    if (currentBarcodeInput) {
      // Only focus if not editing quantity
      if (!isEditingQuantity && !window.matchMedia('(pointer: coarse)').matches) {
        currentBarcodeInput.focus();
      }

      const handleGlobalKeyDown = (e: KeyboardEvent) => {
        // Only allow direct typing into barcode input if it's not focused and key is a digit.
        // The automatic processing is now handled by the debounce effect.
        if (!document.querySelector('dialog[open], .sale-view .fixed.inset-0') && e.key && e.key.match(/^\d$/) && 
            document.activeElement !== currentBarcodeInput && 
            !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) &&
            !document.activeElement.closest('.cart-quantity-input') &&
            !isEditingQuantity) {
          currentBarcodeInput.focus();
          setBarcodeInput(e.key);
          e.preventDefault();
        }
      };

      const handleFocusOut = () => {
        setTimeout(() => {
          if (!window.matchMedia('(pointer: coarse)').matches && document.activeElement && !document.querySelector('dialog[open]') && 
              !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName) &&
              !document.activeElement.closest('.cart-quantity-input') &&
              !isEditingQuantity) {
            currentBarcodeInput.focus();
          }
        }, 100);
      };

      document.addEventListener('keydown', handleGlobalKeyDown);
      currentBarcodeInput.addEventListener('blur', handleFocusOut);

      return () => {
        document.removeEventListener('keydown', handleGlobalKeyDown);
        currentBarcodeInput.removeEventListener('blur', handleFocusOut);
      };
    }
  }, [isEditingQuantity]);

  const handleBarcodeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setBarcodeInput(value);
    setScanFeedback('');
  };

  // Customer phone suggestions
  useEffect(() => {
    if (activeCart.customerPhone && activeCart.customerPhone.trim().length >= 3) {
      const suggestions = customers.filter(customer =>
        customer.phoneNumber.includes(activeCart.customerPhone.trim())
      ).slice(0, 5);
      setCustomerSuggestions(suggestions);
      setShowSuggestions(suggestions.length > 0);
    } else {
      setCustomerSuggestions([]);
      setShowSuggestions(false);
    }
  }, [activeCart.customerPhone, customers]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const customerPhoneInput = document.getElementById('customerPhone');
      const suggestionsContainer = event.target.closest('.customer-suggestions');
      
      if (customerPhoneInput && !customerPhoneInput.contains(event.target) && !suggestionsContainer) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleCheckout = async () => {
    if (checkoutInProgress.current) return;
    if (!activeCart.customerPhone.trim()) {
      alert('Please enter customer phone number');
      return;
    }

    if (activeCartItems.length === 0) {
      alert('Cart is empty');
      return;
    }

    checkoutInProgress.current = true;
    setSavingSale(true);
    const printWindow = window.open('', '_blank', 'width=450,height=700');
    try {
      const sale = await checkout(activeCart.customerPhone.trim(), activeCartId);
      if (!sale) { printWindow?.close(); return; }
      setReceipt(sale);
      setCheckoutSuccess(true);
      setBarcodeInput('');
      if (printWindow) {
        try { printReceipt(sale, activeCart.customerPhone, printWindow); }
        catch { printWindow.close(); }
      }
    } catch (error) {
      printWindow?.close();
      alert(error.message || 'Could not save this sale. Check your storage before retrying.');
    } finally {
      checkoutInProgress.current = false;
      setSavingSale(false);
    }
  };

  const handleDeleteCart = (cartId: string) => {
    try {
      deleteCart(cartId);
    } catch (error) {
      alert(error.message);
    }
  };

  const handleCreateCart = () => {
    const newCartId = createNewCart();
    switchCart(newCartId);
  };

  const handleSwitchCart = (cartId: string) => {
    switchCart(cartId);
  };

  const handleUpdateCustomer = (cartId: string, customerPhone: string) => {
    updateCartCustomer(cartId, customerPhone);
    
    // Close suggestions if customer phone is cleared or changed significantly
    if (!customerPhone || customerPhone.trim().length < 3) {
      setShowSuggestions(false);
    }
  };

  const handleClearCart = () => {
    clearCart();
  };

  const handleAddProduct = (product: Product, quantity = 1, unit: string | null = null) => {
    // Don't auto-show modal, just add the product with specified quantity/unit

    const effectiveUnit = unit || product.unit || 'pc';
    const existingCartItem = activeCartItems.find(item => 
      item.id === product.id && item.unit === effectiveUnit
    );
    const currentCartQuantity = existingCartItem ? existingCartItem.cartQuantity : 0;

    if (currentCartQuantity + quantity > product.quantity) {
      alert(`Cannot add ${formatQuantityWithUnit(quantity, effectiveUnit)} of ${product.name}. Only ${formatQuantityWithUnit(product.quantity - currentCartQuantity, effectiveUnit)} available.`);
      return;
    }

    addToCart(product, quantity, effectiveUnit);
    setSearchQuery('');
    setLimit(12);
    if (!window.matchMedia('(pointer: coarse)').matches) barcodeRef.current?.focus({preventScroll:true});
  };



  const handleOpenQuantitySelector = (product: Product) => {
    setSelectedProduct(product);
    setShowQuantitySelector(true);
  };

  const handleQuantitySelectorConfirm = (quantity: number, unit: string) => {
    if (selectedProduct) {
      handleAddProduct(selectedProduct, quantity, unit);
      setShowQuantitySelector(false);
      setSelectedProduct(null);
    }
  };

  const handleQuantitySelectorClose = () => {
    setShowQuantitySelector(false);
    setSelectedProduct(null);
  };

  return (
    <div className="sale-view">
      <div className="work-title">
        <div><p>{new Date().toLocaleDateString('en-IN', { weekday:'long', month:'long', day:'numeric' })}</p><h1>New sale <span>{nextBill}</span></h1></div>
        <div className="work-buttons">
        <Link className="work-secondary" href="/portal/receipts"><Receipt size={18}/>Receipt design</Link>
        <button className="work-secondary" onClick={()=>{setShowExportModal(true);setExportError('');}} disabled={exporting}>
          {exporting ? 'Preparing…' : 'Export sales'}
        </button>
        </div>
      </div>
      <CartSelector
        carts={carts}
        activeCartId={activeCartId}
        onSwitchCart={handleSwitchCart}
        onCreateCart={handleCreateCart}
        onDeleteCart={handleDeleteCart}
      />

      <div className="sale-columns" id="sale-start">
        <div className="sale-catalog">
          <section className="scan-console">
            <label htmlFor="barcodeScannerInput"><ScanBarcode size={25}/>Scan a product</label>
            <div>
              <input id="barcodeScannerInput" ref={barcodeRef} value={barcodeInput} onChange={handleBarcodeInputChange}
                onKeyDown={e=>{
                  if (e.key==='Enter' && e.currentTarget.value.trim()) {
                    e.preventDefault();
                    processBarcode(e.currentTarget.value);
                  }
                }}
                autoComplete="off" placeholder="Scan or type barcode"/>
              <button disabled={!barcodeInput.trim()} onClick={()=>processBarcode(barcodeInput)}>Add <ArrowRight size={17}/></button>
            </div>
            <small role="status">{scanFeedback || 'Press Enter to add a typed code.'}</small>
          </section>
          <section className="work-panel sale-products">
            <div className="product-heading">
              <h2>Products</h2>
              <Link className="work-link" href="/portal/add-product"><Plus size={17}/>New product</Link>
            </div>
            <div className="shop-search">
              <Search size={18}/>
              <input type="search" aria-label="Find a product to sell" placeholder="Name, barcode or HSN"
                value={searchQuery} onChange={e=>{setSearchQuery(e.target.value);setLimit(12);}}/>
            </div>
            {!searchResults.length && <div className="work-empty">
              <b>{products.length ? 'No matching products' : 'Your shelves are empty'}</b>
              <p>{products.length ? 'Try another name or code.' : 'Add a product to start billing.'}</p>
            </div>}
            <ul>
              {searchResults.slice(0,limit).map(product=>{
                const inCart = activeCartItems.find(item=>item.id===product.id)?.cartQuantity || 0;
                const available = product.quantity - inCart;
                return <li key={product.id}>
                  <div><b>{product.name}</b><small>{product.barcode && product.barcode + ' · '}
                    {available <= 0 ? (inCart ? 'All in cart' : 'Out of stock') : formatQuantityWithUnit(available, product.unit || 'pc')+' left'}</small></div>
                  <strong>₹{Number(product.discountedPrice).toLocaleString('en-IN')}<small>per {product.unit || 'pc'}</small></strong>
                  <div className="sale-item-actions">
                    <button disabled={available<=0} aria-label={'Choose quantity of '+product.name} onClick={()=>handleOpenQuantitySelector(product)}>Qty</button>
                    <button disabled={available<=0} aria-label={'Add '+product.name} onClick={()=>available<1 ? handleOpenQuantitySelector(product) : handleAddProduct(product)}>
                      <Plus size={19}/>
                    </button>
                  </div>
                </li>;
              })}
            </ul>
            {searchResults.length>limit && <button className="show-products" onClick={()=>setLimit(n=>n+24)}>Show more products <ArrowDown size={16}/></button>}
          </section>
          <a className="jump-cart" href="#current-cart">View cart · ₹{cartTotal.toFixed(2)} <ArrowDown size={18}/></a>
        </div>
      <div className="min-w-0 flex flex-col" id="current-cart">
        <div className="card flex-1 flex flex-col sale-cart">
          <div className="receipt-head">
            <h2><ShoppingBag size={20}/>{activeCart.name} · {activeCartItems.length} {activeCartItems.length===1?'item':'items'}</h2>
            {activeCartItems.length>0 && <button onClick={()=>{if (window.confirm('Clear this cart?')) handleClearCart();}}>Clear cart</button>}
          </div>
          <div className="overflow-y-auto flex-grow">
            {activeCartItems.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                <ShoppingBag size={48} className="mx-auto mb-4 text-slate-300" />
                <p>Your cart is empty</p>
                <p className="text-sm mt-2">Scan products or search to add items</p>
              </div>
            ) : (
              <div>
                {activeCartItems.map((item, index) => (
                  <CartItem key={`${item.id}-${item.unit}-${index}`} item={item} />
                ))}
              </div>
            )}
          </div>

          <div className="receipt-footer">
            <div className="flex justify-between items-center mb-4">
              <span className="text-lg font-medium">Total</span>
              <span className="text-xl font-bold">₹{cartTotal.toFixed(2)}</span>
            </div>

            {totalSavings > 0 && (
              <div className="flex justify-between items-center mb-4 text-green-600">
                <span className="text-lg font-medium">Savings</span>
                <span className="text-xl font-bold">₹{totalSavings.toFixed(2)}</span>
              </div>
            )}

            <div className="mb-4">
              <label htmlFor="customerPhone" className="label flex mb-2 items-center">
                <Phone size={16} className="mr-1" />
                Customer phone
              </label>
              <div className="relative">
                <input
                  type="tel"
                  id="customerPhone"
                  className="input w-full"
                  placeholder="Enter customer phone number"
                  value={activeCart.customerPhone || ''}
                  onChange={(e) => {
                    const value = e.target.value;
                    handleUpdateCustomer(activeCartId, value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') {
                      setShowSuggestions(false);
                    }
                  }}
                  pattern="[0-9]{10}"
                  required
                />
                {showSuggestions && customerSuggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 bg-white border border-slate-200 rounded-md shadow-lg z-10 max-h-40 overflow-y-auto customer-suggestions">
                    {customerSuggestions.map((customer) => (
                      <button
                        key={customer.id}
                        type="button"
                        className="w-full text-left px-3 py-2 hover:bg-slate-50 border-b border-slate-100 last:border-b-0"
                        onClick={() => {
                          handleUpdateCustomer(activeCartId, customer.phoneNumber);
                          setShowSuggestions(false); // Close suggestions modal
                        }}
                      >
                        <div className="font-medium">{customer.phoneNumber}</div>
                        <div className="text-xs text-slate-500">
                          Joined: {new Date(customer.createdAt).toLocaleDateString()}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              className="work-action sale-checkout"
              onClick={handleCheckout}
              disabled={savingSale || activeCartItems.length === 0 || !activeCart.customerPhone.trim()}
            >
              {savingSale ? 'Saving…' : 'Checkout · ₹' + cartTotal.toFixed(2)}
            </button>
          </div>
        </div>
        <a className="jump-cart" href="#sale-start">Back to products <ArrowUp size={18}/></a>
      </div>
    </div>

      {checkoutSuccess && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full animate-scale-in p-6 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check size={32} className="text-green-600" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Sale complete</h2>
            <p className="text-slate-600 mb-6">
              Bill {receipt && receiptNumber(receipt)} · ₹{receipt?.total.toFixed(2)} saved on this register.
            </p>
            <button className="work-secondary w-full mb-3" onClick={()=>{
              if (receipt && !printReceipt(receipt,receipt.customerPhone)) alert('Allow pop-ups to print this receipt.');
            }}>Print receipt</button>
            <button
              className="btn btn-primary w-full"
              onClick={() => setCheckoutSuccess(false)}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full animate-scale-in">
            <div className="flex justify-between items-center p-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold">Export Sales Data</h2>
              <button
                className="text-slate-400 hover:text-slate-600"
                onClick={() => {
                  setShowExportModal(false);
                  setExportError('');
                }}
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <p className="text-sm text-slate-600">
                Select a start and end date. We will export month-wise sales details, monthly totals,
                and overall totals for the selected range.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="exportStart">
                    From Date
                  </label>
                  <input
                    id="exportStart"
                    type="date"
                    className="input w-full"
                    value={exportStartDate}
                    onChange={(e) => setExportStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="exportEnd">
                    To Date
                  </label>
                  <input
                    id="exportEnd"
                    type="date"
                    className="input w-full"
                    value={exportEndDate}
                    onChange={(e) => setExportEndDate(e.target.value)}
                  />
                </div>
              </div>
              {exportError && (
                <div className="p-3 rounded-md bg-red-50 text-red-700 text-sm">
                  {exportError}
                </div>
              )}
            </div>
            <div className="flex justify-end space-x-2 p-4 border-t border-slate-200">
              <button
                className="btn btn-outline"
                type="button"
                onClick={() => {
                  setShowExportModal(false);
                  setExportError('');
                }}
                disabled={exporting}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                type="button"
                onClick={handleExportSales}
                disabled={exporting}
              >
                {exporting ? 'Exporting…' : 'Export to Excel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quantity Selector Modal */}
      <QuantitySelectorModal
        isOpen={showQuantitySelector}
        onClose={handleQuantitySelectorClose}
        onConfirm={handleQuantitySelectorConfirm}
        product={selectedProduct}
        currentQuantity={1}
        currentUnit={selectedProduct?.unit || 'pc'}
      />
      
      {/* Bottom spacing */}
      <div className="h-8"></div>
    </div>
  );
};

export default SellPage;
