const Notification = require("../models/Notification");
const { sendEmail } = require("../config/email");

async function createNotification({ title, message, type = "system", channel = "dashboard", targetEmail, order, product, metadata }) {
  const notification = await Notification.create({
    title,
    message,
    type,
    channel,
    targetEmail,
    order,
    product,
    metadata
  });

  if ((channel === "email" || channel === "both") && targetEmail) {
    try {
      await sendEmail({
        to: targetEmail,
        subject: title,
        html: `<h2>${title}</h2><p>${message}</p>`
      });
    } catch (error) {
      console.error("Notification email failed:", error.message);
    }
  }

  return notification;
}

async function getNotifications(req, res) {
  try {
    const notifications = await Notification.find()
      .sort({ createdAt: -1 })
      .limit(80)
      .populate("order", "trackingId status total")
      .populate("product", "name price");

    res.json({ success: true, notifications });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function createManualNotification(req, res) {
  try {
    const { title, message, type, channel, targetEmail } = req.body;

    if (!title || !message) {
      return res.status(400).json({ success: false, message: "Title and message are required" });
    }

    const notification = await createNotification({
      title,
      message,
      type: type || "announcement",
      channel: channel || "dashboard",
      targetEmail
    });

    res.status(201).json({ success: true, notification });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function markNotificationRead(req, res) {
  try {
    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    res.json({ success: true, notification });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function markAllRead(req, res) {
  try {
    await Notification.updateMany({ isRead: false }, { isRead: true });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  createNotification,
  getNotifications,
  createManualNotification,
  markNotificationRead,
  markAllRead
};
