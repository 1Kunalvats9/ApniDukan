'use client';


import React, { useState, useEffect } from 'react';

import {
  Plus, Search, Phone, Building2, Eye, Trash2,
  Upload, X, AlertCircle, CheckCircle, Download,
  FileText, Calendar, DollarSign
} from 'lucide-react';
import Link from 'next/link';
import { useAppContext } from "../../../context/AppContext";
import writeExcelFile from 'write-excel-file/browser';

type Supplier = { _id:string; name:string; phoneNumber:string; contactPerson?:string; address?:string; gstNumber?:string };
type Purchase = { _id:string; partyId:Supplier; billNumber:string; billDate:string; totalAmount:number; paymentStatus:string; billImageUrl?:string };
const PartiesPage = () => {


  // --- Context ---
  const { sales } = useAppContext();

  // --- Component State ---
  const [parties, setParties] = useState<Supplier[]>([]);
  const [bills, setBills] = useState<Purchase[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // --- Modal & Form State ---
  const [showAddParty, setShowAddParty] = useState(false);
  const [showAddBill, setShowAddBill] = useState(false);
  const [selectedParty, setSelectedParty] = useState<Supplier | null>(null);
  const [newParty, setNewParty] = useState({
    name: '',
    contactPerson: '',
    phoneNumber: '',
    address: '',
    gstNumber: ''
  });
  const [newBill, setNewBill] = useState({
    billNumber: '',
    billDate: '',
    totalAmount: '',
    dueDate: '',
    items: [] as {name:string; quantity:string; price:string; hsnSacCode:string}[],
    notes: '',
    billImage: null as File | null
  });
  const [newItem, setNewItem] = useState({
    name: '',
    quantity: '',
    price: '',
    hsnSacCode: ''
  });

  // --- Export State ---
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportMonth, setExportMonth] = useState(new Date().toISOString().slice(0, 7));

  // --- Auth & Data Fetching ---


  const showSessionError = React.useCallback(() => {
    setError('Sign in again to view suppliers. Your local register is still available.');
  }, []);

  const getAuthHeaders = React.useCallback((contentType: string | null = 'application/json') => {
    const token = localStorage.getItem('token');
    const headers: Record<string,string> = { 'Authorization': `Bearer ${token}` };
    if (contentType) {
      headers['Content-Type'] = contentType;
    }
    return headers;
  }, []);

  const fetchParties = React.useCallback(async () => {
    try {
      const response = await fetch('/api/parties', { headers: getAuthHeaders(null) });
      if (response.status === 401) {
        showSessionError();
        return;
      }
      if (!response.ok) throw new Error('Failed to fetch parties');
      const data = await response.json();
      setParties(data);
    } catch (error) {
      console.error('Error fetching parties:', error);
      setError('Could not load parties.');
    }
  }, [getAuthHeaders, showSessionError]);

  const fetchBills = React.useCallback(async () => {
    try {
      const response = await fetch('/api/bills', { headers: getAuthHeaders(null) });
      if (response.status === 401) {
        showSessionError();
        return;
      }
      if (!response.ok) throw new Error('Failed to fetch bills');
      const data = await response.json();
      setBills(data);
    } catch (error) {
      console.error('Error fetching bills:', error);
      setError('Could not load bills.');
    }
  }, [getAuthHeaders, showSessionError]);

  useEffect(() => {
    if (!localStorage.getItem('token') || !navigator.onLine) {
      setError('Supplier records require an online account. Local sales and inventory remain available.');
      return;
    }
    fetchParties();
    fetchBills();
  }, [fetchParties, fetchBills]);

  // --- Event Handlers ---
  const handleAddParty = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch('/api/parties', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(newParty)
      });
      if (response.status === 401) {
        showSessionError();
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Failed to add party');
      setParties([result, ...parties]);
      setNewParty({ name: '', contactPerson: '', phoneNumber: '', address: '', gstNumber: '' });
      setShowAddParty(false);
      setSuccess('Party added successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddBill = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      (Object.keys(newBill) as (keyof typeof newBill)[]).forEach(key => {
        if (key === 'items') {
          formData.append(key, JSON.stringify(newBill[key]));
        } else if (key === 'billImage') {
          if (newBill.billImage) formData.append(key, newBill.billImage);
        } else if (newBill[key] !== null && newBill[key] !== '') {
          formData.append(key, newBill[key]);
        }
      });

      formData.append('partyId', selectedParty._id);

      const response = await fetch('/api/bills', {
        method: 'POST',
        headers: getAuthHeaders(null),
        body: formData
      });

      if (response.status === 401) {
        showSessionError();
        return;
      }

      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Failed to add bill');

      setBills([result, ...bills]);
      setNewBill({ billNumber: '', billDate: '', totalAmount: '', dueDate: '', items: [], notes: '', billImage: null });
      setShowAddBill(false);
      setSelectedParty(null);
      setSuccess('Bill added successfully!');
      setTimeout(() => setSuccess(''), 3000);

    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = () => {
    if (!newItem.name || !newItem.quantity || !newItem.price) {
      setError('Please fill all item details');
      return;
    }
    setNewBill({ ...newBill, items: [...newBill.items, { ...newItem }] });
    setNewItem({ name: '', quantity: '', price: '', hsnSacCode: '' });
    setError('');
  };

  const removeItem = (index: number) => {
    setNewBill({ ...newBill, items: newBill.items.filter((_, i) => i !== index) });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files[0];
    if (file && file.size > 10 * 1024 * 1024) {
      setError('Image size should be less than 10MB');
      return;
    }
    setNewBill({ ...newBill, billImage: file });
  };

  const handleStatusChange = async (billId: string, newStatus: string) => {
    const originalBills = [...bills];
    setBills(prevBills => prevBills.map(b => b._id === billId ? { ...b, paymentStatus: newStatus } : b));
    try {
      const response = await fetch(`/api/bills/${billId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newStatus }),
      });
      if (response.status === 401) {
        showSessionError();
        return;
      }
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update status');
      }
    } catch (err) {
      setBills(originalBills);
      setError(err.message);
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleDeleteParty = async (partyId: string) => {
    if (!window.confirm('Are you sure you want to delete this party? This will also delete all associated bills.')) {
      return;
    }

    try {
      const response = await fetch(`/api/parties/${partyId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });

      if (response.status === 401) {
        showSessionError();
        return;
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete party');
      }

      setParties(parties.filter(p => p._id !== partyId));
      setBills(bills.filter(b => b.partyId?._id !== partyId));
      setSuccess('Party deleted successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      setError(error.message);
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleDeleteBill = async (billId: string) => {
    if (!window.confirm('Are you sure you want to delete this bill?')) {
      return;
    }

    try {
      const response = await fetch(`/api/bills/${billId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });

      if (response.status === 401) {
        showSessionError();
        return;
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete bill');
      }

      setBills(bills.filter(b => b._id !== billId));
      setSuccess('Bill deleted successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      setError(error.message);
      setTimeout(() => setError(''), 3000);
    }
  };

  // Export functions
  const exportCheckoutsJSON = () => {
    const [year, month] = exportMonth.split('-').map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const filteredSales = sales.filter(sale => {
      const saleDate = new Date(sale.date);
      return saleDate >= startDate && saleDate <= endDate;
    });

    const sortedSales = filteredSales.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

    const dataStr = JSON.stringify(sortedSales, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `checkouts_${year}_${month}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const exportCheckoutsExcel = async () => {
    const [year, month] = exportMonth.split('-').map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const filteredSales = sales.filter(sale => {
      const saleDate = new Date(sale.date);
      return saleDate >= startDate && saleDate <= endDate;
    });

    const sortedSales = filteredSales.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

    const excelData = sortedSales.map(sale => ({
      'Sale ID': sale.id,
      'Customer Phone': sale.customerPhone || 'Walk-in',
      'Date': new Date(sale.date).toLocaleDateString(),
      'Time': new Date(sale.date).toLocaleTimeString(),
      'Total Amount': sale.total,
      'Items Count': sale.items.length,
      'Items': sale.items.map(item => `${item.name} (${item.cartQuantity})`).join(', ')
    }));

    const rows = excelData.length
      ? [Object.keys(excelData[0]), ...excelData.map(row => Object.values(row))]
      : [];
    try {
      await writeExcelFile(rows, { sheet: 'Checkouts' }).toFile(`checkouts_${year}_${month}.xlsx`);
    } catch {
      setError('Could not export checkouts. Please try again.');
    }
  };

  const filteredParties = parties.filter(party =>
    party.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (party.phoneNumber && party.phoneNumber.includes(searchQuery))
  );

  const getStatusClasses = (status: string) => {
    switch (status) {
      case 'Paid': return 'bg-green-100 text-green-800 border-green-200';
      case 'Partially Paid': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default: return 'bg-red-100 text-red-800 border-red-200';
    }
  };

  const calculateItemTotal = () => newBill.items.reduce((total, item) => total + (Number(item.quantity) * Number(item.price)), 0);

  // --- JSX Render ---
  return (
    <div className="space-y-6 suppliers">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">Supplier bills</h1>
        <div className="flex flex-wrap gap-2">
          <button 
            className="btn btn-secondary" 
            onClick={() => setShowExportModal(true)}
          >
            <Download size={20} className="mr-2" /> 
            Export sales
          </button>
          <button 
            className="btn btn-primary" 
            onClick={() => setShowAddParty(true)}
          >
            <Plus size={20} className="mr-2" /> 
            Add supplier
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-md flex items-center">
          <AlertCircle size={20} className="mr-2" />
          <span>{error} <Link className="underline" href="/login">Sign in</Link></span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-green-50 border border-green-200 text-green-700 rounded-md flex items-center">
          <CheckCircle size={20} className="mr-2" />
          {success}
        </div>
      )}

      {/* Parties Section */}
      <div className="card">
        <div className="p-4 border-b border-slate-200">
          <div className="flex flex-wrap gap-3 justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Suppliers ({filteredParties.length})</h2>
            <div className="relative w-64 max-w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Find a supplier"
                className="input w-full pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredParties.map((party) => {
              const partyBills = bills.filter(bill => bill.partyId?._id === party._id);
              const totalAmount = partyBills.reduce((sum, bill) => sum + bill.totalAmount, 0);
              const pendingAmount = partyBills
                .filter(bill => bill.paymentStatus !== 'Paid')
                .reduce((sum, bill) => sum + bill.totalAmount, 0);

              return (
                <div key={party._id} className="card border border-slate-200 hover:shadow-md transition-shadow">
                  <div className="p-4 flex flex-col h-full">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-lg font-semibold text-slate-900">{party.name}</h3>
                      <button
                        onClick={() => handleDeleteParty(party._id)}
                        className="text-red-500 hover:text-red-700 p-1"
                        title="Delete Party"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    
                    <div className="space-y-2 text-sm text-slate-600 flex-grow">
                      {party.contactPerson && (
                        <p className="flex items-center">
                          <Building2 size={16} className="mr-2" />
                          {party.contactPerson}
                        </p>
                      )}
                      {party.phoneNumber && (
                        <p className="flex items-center">
                          <Phone size={16} className="mr-2" />
                          {party.phoneNumber}
                        </p>
                      )}
                      {party.address && (
                        <p className="flex items-center">
                          <Building2 size={16} className="mr-2" />
                          {party.address}
                        </p>
                      )}
                      {party.gstNumber && (
                        <p className="text-xs">GST: {party.gstNumber}</p>
                      )}
                    </div>
                    
                    <div className="mt-4 pt-4 border-t border-slate-200">
                      <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                        <div className="text-center">
                          <p className="font-medium text-slate-700">{partyBills.length}</p>
                          <p className="text-xs text-slate-500">Bills</p>
                        </div>
                        <div className="text-center">
                          <p className="font-medium text-green-600">₹{totalAmount.toFixed(2)}</p>
                          <p className="text-xs text-slate-500">Total</p>
                        </div>
                      </div>
                      
                      {pendingAmount > 0 && (
                        <div className="mb-3 text-center">
                          <p className="text-sm font-medium text-red-600">₹{pendingAmount.toFixed(2)} Pending</p>
                        </div>
                      )}
                      
                      <button
                        className="btn btn-primary w-full"
                        onClick={() => {
                          setSelectedParty(party);
                          setShowAddBill(true);
                        }}
                      >
                        <Plus size={16} className="mr-2" /> Add Bill
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bills Section */}
      <div className="card">
        <div className="p-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold">Recent Bills ({bills.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Party</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Bill No.</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Date</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Amount</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {bills.slice(0, 20).map((bill) => (
                <tr key={bill._id} className="hover:bg-slate-50">
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-900">
                    {bill.partyId?.name || 'N/A'}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-900">
                    {bill.billNumber}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-900">
                    {new Date(bill.billDate).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-slate-900">
                    ₹{bill.totalAmount.toFixed(2)}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <select
                      value={bill.paymentStatus}
                      onChange={(e) => handleStatusChange(bill._id, e.target.value)}
                      className={`text-xs font-medium rounded-full px-2 py-1 border focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-500 cursor-pointer ${getStatusClasses(bill.paymentStatus)}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex items-center space-x-2">
                      {bill.billImageUrl && (
                        <button
                          className="p-1 text-indigo-600 hover:text-indigo-800"
                          onClick={() => window.open(bill.billImageUrl, '_blank')}
                          title="View Bill Image"
                        >
                          <Eye size={18} />
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteBill(bill._id)}
                        className="p-1 text-red-600 hover:text-red-800"
                        title="Delete Bill"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex justify-between items-center p-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold">Export Monthly Checkouts</h2>
              <button aria-label="Close dialog" onClick={() => setShowExportModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} aria-label="Close dialog" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="label">Select Month</label>
                <input
                  type="month"
                  className="input w-full"
                  value={exportMonth}
                  onChange={(e) => setExportMonth(e.target.value)}
                />
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={exportCheckoutsJSON}
                  className="btn btn-outline flex-1"
                >
                  <FileText size={16} className="mr-2" />
                  Export JSON
                </button>
                <button
                  onClick={exportCheckoutsExcel}
                  className="btn btn-primary flex-1"
                >
                  <Download size={16} className="mr-2" />
                  Export Excel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Party Modal */}
      {showAddParty && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex justify-between items-center p-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold">Add supplier</h2>
              <button aria-label="Close dialog" onClick={() => setShowAddParty(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} aria-label="Close dialog" />
              </button>
            </div>
            <form onSubmit={handleAddParty} className="p-4 space-y-4">
              <div>
                <label className="label">Party Name *</label>
                <input
                  type="text"
                  className="input w-full"
                  value={newParty.name}
                  onChange={(e) => setNewParty({ ...newParty, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Contact Person</label>
                <input
                  type="text"
                  className="input w-full"
                  value={newParty.contactPerson}
                  onChange={(e) => setNewParty({ ...newParty, contactPerson: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Phone Number *</label>
                <input
                  type="tel"
                  className="input w-full"
                  value={newParty.phoneNumber}
                  onChange={(e) => setNewParty({ ...newParty, phoneNumber: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Address</label>
                <textarea
                  className="input w-full"
                  rows={3}
                  value={newParty.address}
                  onChange={(e) => setNewParty({ ...newParty, address: e.target.value })}
                />
              </div>
              <div>
                <label className="label">GST Number</label>
                <input
                  type="text"
                  className="input w-full"
                  value={newParty.gstNumber}
                  onChange={(e) => setNewParty({ ...newParty, gstNumber: e.target.value })}
                />
              </div>
              <div className="flex justify-end space-x-2 pt-4">
                <button type="button" className="btn btn-outline" onClick={() => setShowAddParty(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Adding...' : 'Add Party'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Bill Modal */}
      {showAddBill && selectedParty && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-4 border-b border-slate-200 sticky top-0 bg-white">
              <h2 className="text-lg font-semibold">Add Bill for {selectedParty.name}</h2>
              <button onClick={() => { setShowAddBill(false); setSelectedParty(null); }} className="text-slate-400 hover:text-slate-600">
                <X size={20} aria-label="Close dialog" />
              </button>
            </div>
            <form onSubmit={handleAddBill} className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label">Bill Number *</label>
                  <input
                    type="text"
                    className="input w-full"
                    value={newBill.billNumber}
                    onChange={(e) => setNewBill({ ...newBill, billNumber: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Bill Date *</label>
                  <input
                    type="date"
                    className="input w-full"
                    value={newBill.billDate}
                    onChange={(e) => setNewBill({ ...newBill, billDate: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Total Amount *</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input w-full"
                    value={newBill.totalAmount}
                    onChange={(e) => setNewBill({ ...newBill, totalAmount: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Due Date</label>
                  <input
                    type="date"
                    className="input w-full"
                    value={newBill.dueDate}
                    onChange={(e) => setNewBill({ ...newBill, dueDate: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="label">Items</label>
                <div className="border border-slate-200 rounded-md p-4 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                    <input
                      type="text"
                      placeholder="Item name"
                      className="input"
                      value={newItem.name}
                      onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                    />
                    <input
                      type="number"
                      placeholder="Quantity"
                      className="input"
                      value={newItem.quantity}
                      onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })}
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Price"
                      className="input"
                      value={newItem.price}
                      onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                    />
                    <input
                      type="text"
                      placeholder="HSN/SAC"
                      className="input"
                      value={newItem.hsnSacCode}
                      onChange={(e) => setNewItem({ ...newItem, hsnSacCode: e.target.value })}
                    />
                  </div>
                  <button type="button" className="btn btn-outline" onClick={handleAddItem}>
                    <Plus size={16} className="mr-2" /> Add Item
                  </button>

                  {newBill.items.length > 0 && (
                    <div className="mt-4">
                      <h4 className="font-medium mb-2">Added Items:</h4>
                      <div className="space-y-2">
                        {newBill.items.map((item, index) => (
                          <div key={index} className="flex justify-between items-center p-2 bg-slate-50 rounded">
                            <span>{item.name} - Qty: {item.quantity} - ₹{item.price}</span>
                            <button
                              type="button"
                              onClick={() => removeItem(index)}
                              className="text-red-600 hover:text-red-800"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 text-right font-medium">
                        Total: ₹{calculateItemTotal().toFixed(2)}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="label">Upload Bill Image</label>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-300 border-dashed rounded-md">
                  <div className="space-y-1 text-center">
                    <Upload className="mx-auto h-12 w-12 text-slate-400" />
                    <div className="flex text-sm text-slate-600">
                      <label htmlFor="bill-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-indigo-600 hover:text-indigo-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-indigo-500">
                        <span>Upload a file</span>
                        <input id="bill-upload" name="bill-upload" type="file" className="sr-only" accept="image/*" onChange={handleImageUpload} />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-slate-500">PNG, JPG, GIF up to 10MB</p>
                    {newBill.billImage && (
                      <p className="text-sm text-green-600">File selected: {newBill.billImage.name}</p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="label">Notes</label>
                <textarea
                  className="input w-full"
                  rows={3}
                  value={newBill.notes}
                  onChange={(e) => setNewBill({ ...newBill, notes: e.target.value })}
                  placeholder="Additional notes..."
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4">
                <button type="button" className="btn btn-outline" onClick={() => { setShowAddBill(false); setSelectedParty(null); }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Adding Bill...' : 'Add Bill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PartiesPage;