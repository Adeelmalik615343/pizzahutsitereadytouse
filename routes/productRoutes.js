const express = require("express");
const {
  getProducts,
  getAdminProducts,
  getProduct,
  getCategories,
  createProduct,
  updateProduct,
  deleteProduct
} = require("../controllers/productController");
const { requireAdmin } = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();

router.get("/", getProducts);
router.get("/categories", getCategories);
router.get("/admin", requireAdmin, getAdminProducts);
router.post("/admin", requireAdmin, upload.single("image"), createProduct);
router.put("/admin/:id", requireAdmin, upload.single("image"), updateProduct);
router.delete("/admin/:id", requireAdmin, deleteProduct);
router.get("/:idOrSlug", getProduct);

module.exports = router;
