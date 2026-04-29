const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY || "missing_key");
const Order = require("../models/Order");
const { normalizeItems, calculateOrder, generateTrackingId } = require("./orderController");
const { createNotification } = require("./notificationController");

function originFromRequest(req) {
  return process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`;
}

function toCents(value) {
  return Math.max(Math.round(Number(value || 0) * 100), 0);
}

async function createCheckoutSession(req, res) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return res.status(500).json({ success: false, message: "Stripe secret key is not configured" });
    }

    const items = await normalizeItems(req.body.items || []);

    if (!items.length) {
      return res.status(400).json({ success: false, message: "Cart is empty" });
    }

    const customer = req.body.customer || {
      name: "Pizza Hut Guest",
      email: req.body.email || "guest@example.com",
      phone: ""
    };
    const address = req.body.address || {
      line1: "Stripe checkout customer",
      city: "",
      notes: ""
    };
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
      paymentMethod: "stripe",
      paymentStatus: "pending",
      status: "received",
      statusHistory: [{ status: "received", note: "Stripe checkout started" }]
    });

    const lineItems = items.map((item) => ({
      price_data: {
        currency: totals.settings.currency || "usd",
        product_data: {
          name: item.name,
          images: item.image ? [item.image] : []
        },
        unit_amount: toCents(item.price)
      },
      quantity: item.quantity
    }));

    if (totals.deliveryFee > 0) {
      lineItems.push({
        price_data: {
          currency: totals.settings.currency || "usd",
          product_data: { name: "Delivery fee" },
          unit_amount: toCents(totals.deliveryFee)
        },
        quantity: 1
      });
    }

    if (totals.tax > 0) {
      lineItems.push({
        price_data: {
          currency: totals.settings.currency || "usd",
          product_data: { name: "Estimated tax" },
          unit_amount: toCents(totals.tax)
        },
        quantity: 1
      });
    }

    const origin = originFromRequest(req);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: customer.email,
      line_items: lineItems,
      success_url: `${origin}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?payment=cancelled`,
      metadata: {
        orderId: order._id.toString(),
        trackingId: order.trackingId
      }
    });

    order.stripeSessionId = session.id;
    await order.save();

    await createNotification({
      title: "Stripe checkout started",
      message: `${order.trackingId} started Stripe checkout for $${order.total.toFixed(2)}.`,
      type: "payment",
      order: order._id
    });

    res.json({ success: true, url: session.url, sessionId: session.id, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function verifyCheckoutSession(req, res) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return res.status(500).json({ success: false, message: "Stripe secret key is not configured" });
    }

    const session = await stripe.checkout.sessions.retrieve(req.params.sessionId);
    const order = await Order.findOne({ stripeSessionId: session.id });

    if (order && session.payment_status === "paid" && order.paymentStatus !== "paid") {
      order.paymentStatus = "paid";
      order.statusHistory.push({ status: order.status, note: "Stripe payment confirmed" });
      await order.save();

      await createNotification({
        title: "Payment received",
        message: `${order.trackingId} was paid with Stripe.`,
        type: "payment",
        order: order._id
      });
    }

    res.json({ success: true, session, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

function getStripeConfig(req, res) {
  res.json({
    success: true,
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || ""
  });
}

module.exports = { createCheckoutSession, verifyCheckoutSession, getStripeConfig };
