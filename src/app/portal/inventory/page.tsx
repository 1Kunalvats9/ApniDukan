'use client';
import type { Product } from '@/lib/backup/types';


import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { useState } from 'react';
import { Plus, Search, X, ArrowUp, ArrowDown, ArrowUpDown, Edit, Trash2, ShoppingCart } from 'lucide-react';
import { useAppContext } from '../../../context/AppContext';
import { getUnitById, formatQuantityWithUnit, UNITS, getUnitsByType, UNIT_TYPES } from '../../../utils/units';

const Inventory = () => {
  const { products, searchProducts, updateProduct, deleteProduct, addToCart } = useAppContext();
  const [searchQuery, setSearchQuery] = useState('');
  const params = useSearchParams();
  React.useEffect(() => { setSearchQuery(params.get('q') || ''); setStock('all'); }, [params]);
  const [sortBy, setSortBy] = useState('name'); 
  const [sortDirection, setSortDirection] = useState('asc');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [feedback, setFeedback] = useState('');
  const [stock, setStock] = useState('all'); 

  const [visible,setVisible] = useState(60);
  const filteredProducts = React.useMemo(() => {
    const found = searchQuery.trim() ? searchProducts(searchQuery) : products;
    if (stock === 'all') return found;
    return found.filter(p => stock === 'low' ? p.quantity > 0 && p.quantity < 5 : p.quantity <= 0);
  }, [searchQuery, searchProducts, stock, products]);

  const sortedProducts = React.useMemo(() => [...filteredProducts].sort((a,b) => {
    if (sortBy === 'name') {
      return sortDirection === 'asc'
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name);
    } else if (sortBy === 'price') {
      return sortDirection === 'asc'
        ? a.discountedPrice - b.discountedPrice
        : b.discountedPrice - a.discountedPrice;
    } else { 
      return sortDirection === 'asc'
        ? a.quantity - b.quantity
        : b.quantity - a.quantity;
    }
  }), [filteredProducts, sortBy, sortDirection]);

  const handleSort = (newSortBy: string) => { 
    if (sortBy === newSortBy) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(newSortBy);
      setSortDirection('asc');
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
  };

  const handleUpdateProduct = async (e: React.FormEvent<HTMLFormElement>) => { 
    e.preventDefault();
    if (editingProduct) {
      try {
        await updateProduct(editingProduct);
        setFeedback('Product updated.');
        setEditingProduct(null);
      } catch (error) { window.alert(error.message); }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { 
    const { name, value } = e.target;
    
    let processedValue: string | number = value;
    if (name === 'quantity') {
      // For quantity, ensure integer values for piece units
      const unit = getUnitById(editingProduct.unit || 'pc');
      if (unit?.type === 'piece') {
        processedValue = parseInt(value) || 0;
      } else {
        processedValue = parseFloat(value) || 0;
      }
    } else if (name === 'costPrice' || name === 'originalPrice' || name === 'discountedPrice') {
      processedValue = parseFloat(value) || 0;
    }
    
    if (editingProduct) {
      setEditingProduct({
        ...editingProduct,
        [name]: processedValue,
      });
    }
  };

  const handleDelete = async (productId: string) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try { await deleteProduct(productId); setFeedback('Product removed.'); } catch (error) { setFeedback(error.message); }
    }
  };

  function sortButton(key: string, title: string) {
    const SortIcon = key !== sortBy ? ArrowUpDown : sortDirection === 'asc' ? ArrowUp : ArrowDown;
    return <button type="button" className="sort-button" onClick={() => handleSort(key)}
      aria-label={'Sort by ' + title + (key === sortBy ? ', now ' + (sortDirection === 'asc' ? 'ascending' : 'descending') : '')}>
      {title}<SortIcon size={16}/>
    </button>;
  }
  return (
    <div className="stock-page">
      <div className="work-title">
        <div><p>{products.length} products · {products.filter(p=>p.quantity <= 0).length} out of stock</p><h1>Inventory</h1></div>
        <Link className="work-action" href="/portal/add-product"><Plus size={19}/>Add product</Link>
      </div>
      <div className="stock-tools">
        <div className="shop-search">
          <Search size={19}/>
          <input aria-label="Filter inventory" placeholder="Name, barcode or HSN" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}/>
          {searchQuery && <button aria-label="Clear filter" onClick={()=>setSearchQuery('')}><X size={18}/></button>}
        </div>
        <select className="input" aria-label="Stock filter" value={stock} onChange={e=>setStock(e.target.value)}>
          <option value="all">All stock</option><option value="low">Low stock</option><option value="empty">Out of stock</option>
        </select>
      </div>
      {feedback && <div role="status" className="backup-notice">{feedback}<button aria-label="Dismiss" onClick={()=>setFeedback('')}><X size={18}/></button></div>}
      <div className="work-panel">
        <div className="stock-line stock-head">
          {sortButton('name','Product')}{sortButton('price','Price')}{sortButton('quantity','Stock')}<span>Actions</span>
        </div>
        {sortedProducts.slice(0,visible).map(product => <div key={product.id} className="stock-line">
          <div className="stock-name"><b>{product.name}</b><small>{product.barcode || 'No barcode'}{product.hsnSacCode && ' · HSN ' + product.hsnSacCode}</small></div>
          <div><b>₹{product.discountedPrice.toLocaleString('en-IN')}</b> / {product.unit || 'pc'}
            {product.originalPrice > product.discountedPrice && <small><s>₹{product.originalPrice}</s></small>}</div>
          <div><span className="stock-level" data-level={product.quantity <= 0 ? 'none' : product.quantity < 5 ? 'low' : 'good'}>
            {product.quantity <= 0 ? 'Out of stock' : formatQuantityWithUnit(product.quantity,product.unit || 'pc')}</span></div>
          <div className="stock-actions">
            <button aria-label={'Edit '+product.name} title="Edit product" onClick={()=>handleEdit(product)}><Edit size={18}/></button>
            <button aria-label={'Add '+product.name+' to cart'} title="Add to cart" disabled={product.quantity<1}
              onClick={()=>{addToCart(product,1); setFeedback(product.name + ' added to the active cart.');}}><ShoppingCart size={18}/></button>
            <button aria-label={'Delete '+product.name} title="Delete product" onClick={()=>handleDelete(product.id)}><Trash2 size={18}/></button>
          </div>
        </div>)}
        {sortedProducts.length > visible && <button className="work-link w-full py-4" onClick={()=>setVisible(n=>n+60)}>Show more products <ArrowDown size={16}/></button>}
        {!sortedProducts.length && <div className="work-empty"><b>{products.length ? 'No matching products' : 'No products yet'}</b>
          {products.length ? <button className="work-link" onClick={()=>{setStock('all'); setSearchQuery('');}}>Clear filters</button>
            : <Link className="work-secondary" href="/portal/add-product">Add your first product</Link>}</div>}
      </div>

      {editingProduct && (
        <div role="dialog" aria-label="Edit product" aria-modal="true" className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full animate-scale-in">
            <div className="flex justify-between items-center p-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold">Edit Product</h2>
              <button
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close editor" onClick={() => setEditingProduct(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpdateProduct} className="p-4">
              <div className="space-y-4">
                <div>
                  <label htmlFor="name" className="label">Product Name</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    className="input w-full"
                    value={editingProduct.name}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="hsnSacCode" className="label">HSN/SAC Code</label>
                  <input
                    type="text"
                    id="hsnSacCode"
                    name="hsnSacCode"
                    className="input w-full"
                    value={editingProduct.hsnSacCode || ''}
                    onChange={handleInputChange}
                    placeholder="Enter HSN/SAC code (optional)"
                  />
                </div>

                <div>
                  <label htmlFor="unit" className="label">Unit Type</label>
                  <select
                    id="unit"
                    name="unit"
                    className="input w-full"
                    value={editingProduct.unit || 'pc'}
                    onChange={handleInputChange}
                    required
                  >
                    <optgroup label="Piece Units">
                      {getUnitsByType(UNIT_TYPES.PIECE).map(unit => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name} ({unit.symbol})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Weight Units">
                      {getUnitsByType(UNIT_TYPES.WEIGHT).map(unit => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name} ({unit.symbol})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Volume Units">
                      {getUnitsByType(UNIT_TYPES.VOLUME).map(unit => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name} ({unit.symbol})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Length Units">
                      {getUnitsByType(UNIT_TYPES.LENGTH).map(unit => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name} ({unit.symbol})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label htmlFor="barcode" className="label">Barcode</label>
                  <input
                    type="text"
                    id="barcode"
                    name="barcode"
                    className="input w-full"
                    value={editingProduct.barcode}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <label className="label grid gap-1">Cost price (₹)
                  <input type="number" name="costPrice" className="input w-full" value={editingProduct.costPrice ?? 0}
                    onChange={handleInputChange} min="0" step="0.01" required />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="originalPrice" className="label">Original Price</label>
                    <input
                      type="number"
                      id="originalPrice"
                      name="originalPrice"
                      className="input w-full"
                      value={editingProduct.originalPrice}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="discountedPrice" className="label">Selling Price</label>
                    <input
                      type="number"
                      id="discountedPrice"
                      name="discountedPrice"
                      className="input w-full"
                      value={editingProduct.discountedPrice}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="quantity" className="label">
                    Quantity ({getUnitById(editingProduct.unit || 'pc')?.symbol || 'pc'})
                  </label>
                  <input
                    type="number"
                    id="quantity"
                    name="quantity"
                    className="input w-full"
                    value={editingProduct.quantity}
                    onChange={handleInputChange}
                    min="0"
                    step="1"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end mt-6 space-x-2">
                <button
                  type="button"
                  className="btn btn-outline"
                  aria-label="Close editor" onClick={() => setEditingProduct(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default function InventoryPage() { return <React.Suspense><Inventory /></React.Suspense>; }
