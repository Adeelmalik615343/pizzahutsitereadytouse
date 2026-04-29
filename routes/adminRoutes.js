const express = require("express");
const { loginAdmin, getDashboard } = require("../controllers/adminController");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.post("/login", loginAdmin);
router.get("/dashboard", requireAdmin, getDashboard);
router.get("/verify", requireAdmin, (req, res) => {
  res.json({ success: true, admin: req.admin });
});

module.exports = router;
