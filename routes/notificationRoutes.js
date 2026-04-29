const express = require("express");
const {
  getNotifications,
  createManualNotification,
  markNotificationRead,
  markAllRead
} = require("../controllers/notificationController");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAdmin, getNotifications);
router.post("/", requireAdmin, createManualNotification);
router.put("/read-all", requireAdmin, markAllRead);
router.put("/:id/read", requireAdmin, markNotificationRead);

module.exports = router;
