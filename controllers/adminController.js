const Product = require("../models/Product");
const Order = require("../models/Order");
const Notification = require("../models/Notification");
const { signAdminToken } = require("../middleware/auth");

async function loginAdmin(req, res) {
  const { email, password } = req.body;

  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    return res.status(500).json({ success: false, message: "Admin credentials are not configured" });
  }

  if (email !== process.env.ADMIN_EMAIL || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ success: false, message: "Invalid admin credentials" });
  }

  res.json({
    success: true,
    token: signAdminToken(),
    admin: { email }
  });
}

async function getDashboard(req, res) {
  try {
    const [productCount, orderCount, unreadNotifications, recentOrders, revenue] = await Promise.all([
      Product.countDocuments(),
      Order.countDocuments(),
      Notification.countDocuments({ isRead: false }),
      Order.find().sort({ createdAt: -1 }).limit(6),
      Order.aggregate([
        { $match: { status: { $ne: "cancelled" } } },
        { $group: { _id: null, total: { $sum: "$total" } } }
      ])
    ]);

    res.json({
      success: true,
      stats: {
        productCount,
        orderCount,
        unreadNotifications,
        revenue: revenue[0]?.total || 0
      },
      recentOrders
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = { loginAdmin, getDashboard };
