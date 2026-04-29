const express = require("express");
const { getSettings, updateSettings } = require("../controllers/settingController");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/", getSettings);
router.put("/", requireAdmin, updateSettings);

module.exports = router;
