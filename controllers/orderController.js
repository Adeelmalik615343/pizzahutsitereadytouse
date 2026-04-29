const Product = require("../models/Product");
const Order = require("../models/Order");
const { getStoreSettings } = require("./settingController");
const { createNotification } = require("./notificationController");
const { sendEmail } = require("../config/email");

const STATUS_LABELS = {
  received: "Order received",
  preparing: "In the oven",
  "quality-check": "Quality check",
  "out-for-delivery": "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled"
};

function generateTrackingId() {
  const stamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PH-${stamp}-${random}`;
}

function roundMoney(value) {
  return Math.round(Number(value || 0) * 100) / 100;
}

async function normalizeItems(items = []) {
  const normalized = [];

  for (const item of items) {
    const productId = item.productId || item.product || item._id || item.id;
    const product = productId ? await Product.findById(productId).catch(() => null) : null;
    const quantity = Math.max(Number(item.quantity || 1), 1);
    const price = product ? product.price : Number(item.price || 0);

    if (!product && (!item.name || !price)) continue;

    normalized.push({
      product: product?._id,
      name: product?.name || item.name,
      price: roundMoney(price),
      quantity,
      image: product?.image?.url || item.image || "",
      size: item.size || "",
      crust: item.crust || ""
    });
  }

  return normalized;
}

async function calculateOrder(items) {
  const settings = await getStoreSettings();
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const tax = roundMoney(subtotal * Number(settings.taxRate || 0));
  const deliveryFee = subtotal >= Number(settings.minDeliveryAmount || 0) ? Number(settings.deliveryFee || 0) : Number(settings.deliveryFee || 0);
  const total = roundMoney(subtotal + tax + deliveryFee);

  return { subtotal, tax, deliveryFee: roundMoney(deliveryFee), total, settings };
}

function buildOrderEmail(order) {
  const rows = order.items
    .map((item) => `<li>${item.quantity} x ${item.name} - $${roundMoney(item.price * item.quantity).toFixed(2)}</li>`)
    .join("");

  return `
    <h2>${STATUS_LABELS[order.status] || "Order update"}</h2>
    <p>Hi ${order.customer.name},</p>
    <p>Your Pizza Hut order is now: <strong>${STATUS_LABELS[order.status]}</strong>.</p>
    <p><strong>Tracking ID:</strong> ${order.trackingId}</p>
    <ul>${rows}</ul>
    <p><strong>Total:</strong> $${order.total.toFixed(2)}</p>
  `;
}

async function getOrders(req, res) {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).populate("items.product", "name category");
    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function createOrder(req, res) {
  try {
    const bodyItems = req.body.items || req.body.products || [];
    const items = await normalizeItems(bodyItems);
    const customer = req.body.customer || {
      name: req.body.name,
      email: req.body.email,
      phone: req.body.phone
    };
    const address = req.body.address && typeof req.body.address === "object"
      ? req.body.address
      : {
          line1: req.body.address,
          city: req.body.city,
          notes: req.body.notes,
          lat: req.body.latitude,
          lng: req.body.longitude
        };

    if (!customer.name || !customer.email || !address.line1 || !items.length) {
      return res.status(400).json({ success: false, message: "Customer, address, and items are required" });
    }

    const totals = await calculateOrder(items);
    const order = await Order.create({
      trackingId: generateTrackingId(),
      customer,
      address,
      items,
      subtotal: totals.subtotal,
      tax: totals.tax,
      deliveryFee: totals.deliveryFee,
      total: totals.total,
      paymentMethod: req.body.paymentMethod || "cod",
      paymentStatus: req.body.paymentMethod === "stripe" ? "pending" : "pending",
      status: "received",
      statusHistory: [{ status: "received", note: "Order placed" }]
    });

    await createNotification({
      title: "New order received",
      message: `${order.customer.name} placed order ${order.trackingId} for $${order.total.toFixed(2)}.`,
      type: "order",
      order: order._id
    });

    await sendEmail({
      to: order.customer.email,
      subject: `Pizza Hut order ${order.trackingId}`,
      html: buildOrderEmail(order)
    }).catch((error) => console.error("Order email failed:", error.message));

    res.status(201).json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function trackOrder(req, res) {
  try {
    const order = await Order.findOne({ trackingId: req.params.trackingId });

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function updateOrder(req, res) {
  try {
    const { status, paymentStatus, adminNote } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const statusChanged = status && status !== order.status;

    if (status) {
      order.status = status;
      order.statusHistory.push({ status, note: adminNote || "Updated by admin" });
    }

    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (adminNote !== undefined) order.adminNote = adminNote;

    await order.save();

    if (statusChanged) {
      const label = STATUS_LABELS[order.status] || order.status;

      await createNotification({
        title: `Order ${label}`,
        message: `${order.trackingId} changed to ${label}.`,
        type: "order",
        channel: "both",
        targetEmail: order.customer.email,
        order: order._id
      });

      await sendEmail({
        to: order.customer.email,
        subject: `Pizza Hut update: ${label}`,
        html: buildOrderEmail(order)
      }).catch((error) => console.error("Status email failed:", error.message));
    }

    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function deleteOrder(req, res) {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    await createNotification({
      title: "Order deleted",
      message: `${order.trackingId} was deleted by admin.`,
      type: "order"
    });

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function updateLocation(req, res) {
  try {
    const order = await Order.findOne({ trackingId: req.params.trackingId });

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    order.address.lat = Number(req.body.lat);
    order.address.lng = Number(req.body.lng);
    await order.save();

    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  STATUS_LABELS,
  generateTrackingId,
  normalizeItems,
  calculateOrder,
  getOrders,
  createOrder,
  trackOrder,
  updateOrder,
  deleteOrder,
  updateLocation
};
