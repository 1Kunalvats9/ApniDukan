import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

export async function POST(request: Request) {
  // This export covers the entire legacy database, not one shop.
  const allowedId = process.env.LEGACY_TRANSFER_USER_ID;
  if (!allowedId) return new Response(null, { status: 404 });

  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof user === 'string' || user.id !== allowedId) return new Response(null, { status: 403 });
  } catch {
    return new Response(null, { status: 401 });
  }

  const db2 = mongoose.createConnection();
  try {
    await db2.openUri(process.env.MONGODB_URI2);

    const Inventory = db2.model('Inventory', new mongoose.Schema({
      inventory: [{
        itemName: String,
        quantity: Number,
        originalPrice: Number,
        discountedPrice: Number,
        barcode: Number
      }]
    }));

    const OrderHistory = db2.model('OrderHistory', new mongoose.Schema({
      customerPhoneNumber: String,
      products: [{
        itemName: String,
        quantity: Number,
        price: Number
      }],
      orderTime: Date,
      totalAmount: Number
    }));

    const inventoryData = await Inventory.find();
    const orderHistoryData = await OrderHistory.find();

    const transformedProducts = inventoryData[0]?.inventory.map(item => ({
      name: item.itemName,
      barcode: item.barcode.toString(),
      originalPrice: item.originalPrice,
      discountedPrice: item.discountedPrice,
      quantity: item.quantity,
      createdAt: new Date(),
      updatedAt: new Date()
    })) || [];

    const transformedSales = orderHistoryData.map(order => ({
      customerId: '',
      customerPhone: order.customerPhoneNumber || 'Walk-in',
      items: order.products.map(product => ({
        name: product.itemName,
        cartQuantity: product.quantity,
        discountedPrice: product.price
      })),
      total: order.totalAmount,
      date: order.orderTime
    }));

    const uniqueCustomers = [...new Set(orderHistoryData
      .map(order => order.customerPhoneNumber)
      .filter(phone => phone))]
      .map(phone => ({
        id: new mongoose.Types.ObjectId().toString(),
        phoneNumber: phone,
        purchases: [] as unknown[]
      }));

    return NextResponse.json({
      products: transformedProducts,
      sales: transformedSales,
      customers: uniqueCustomers
    }, { status: 200 });

  } catch (error) {
    console.error('Data transfer error:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  } finally {
    await db2.close();
  }
}
