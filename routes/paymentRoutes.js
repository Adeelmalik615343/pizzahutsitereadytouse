const express = require("express");
const {
  createCheckoutSession,
  verifyCheckoutSession,
  getStripeConfig
} = require("../controllers/paymentController");

const router = express.Router();

router.get("/config", getStripeConfig);
router.post("/create-checkout-session", createCheckoutSession);
router.get("/session/:sessionId", verifyCheckoutSession);

module.exports = router;
