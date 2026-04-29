const express = require("express");
const {
  getOrders,
  createOrder,
  trackOrder,
  updateOrder,
  deleteOrder,
  updateLocation
} = require("../controllers/orderController");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.post("/", createOrder);
router.get("/track/:trackingId", trackOrder);
router.post("/location/:trackingId", requireAdmin, updateLocation);
router.get("/admin", requireAdmin, getOrders);
router.put("/admin/:id", requireAdmin, updateOrder);
router.delete("/admin/:id", requireAdmin, deleteOrder);

module.exports = router;
