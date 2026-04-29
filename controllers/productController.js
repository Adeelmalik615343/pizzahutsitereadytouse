const mongoose = require("mongoose");
const Product = require("../models/Product");
const cloudinary = require("../config/cloudinary");
const { createNotification } = require("./notificationController");

function slugify(value) {
  return value
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

function toArray(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function productPayload(body, file) {
  const payload = {
    name: body.name,
    description: body.description,
    price: Number(body.price),
    compareAtPrice: body.compareAtPrice ? Number(body.compareAtPrice) : undefined,
    category: body.category || "pizza",
    badges: toArray(body.badges),
    sizes: toArray(body.sizes),
    crusts: toArray(body.crusts),
    toppings: toArray(body.toppings),
    calories: body.calories ? Number(body.calories) : undefined,
    prepTime: body.prepTime ? Number(body.prepTime) : 25,
    sortOrder: body.sortOrder ? Number(body.sortOrder) : 0,
    isFeatured: body.isFeatured === "true" || body.isFeatured === true,
    isAvailable: body.isAvailable === undefined ? true : body.isAvailable === "true" || body.isAvailable === true
  };

  if (payload.name) {
    payload.slug = slugify(payload.name);
  }

  if (file) {
    payload.image = {
      url: file.path,
      publicId: file.filename
    };
  } else if (body.imageUrl) {
    payload.image = {
      url: body.imageUrl,
      publicId: body.imagePublicId || ""
    };
  }

  return payload;
}

async function makeUniqueSlug(name, currentId) {
  const baseSlug = slugify(name);
  let slug = baseSlug;
  let suffix = 2;

  while (await Product.findOne({ slug, _id: { $ne: currentId } })) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  return slug;
}

async function getProducts(req, res) {
  try {
    const { category, featured, includeUnavailable } = req.query;
    const query = {};

    if (category && category !== "all") query.category = category;
    if (featured === "true") query.isFeatured = true;
    if (includeUnavailable !== "true") query.isAvailable = true;

    const products = await Product.find(query).sort({ sortOrder: 1, createdAt: -1 });
    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getAdminProducts(req, res) {
  try {
    const products = await Product.find().sort({ sortOrder: 1, createdAt: -1 });
    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getProduct(req, res) {
  try {
    const query = mongoose.isValidObjectId(req.params.idOrSlug)
      ? { $or: [{ _id: req.params.idOrSlug }, { slug: req.params.idOrSlug }] }
      : { slug: req.params.idOrSlug };
    const product = await Product.findOne(query);

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getCategories(req, res) {
  try {
    const categories = await Product.distinct("category", { isAvailable: true });
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function createProduct(req, res) {
  try {
    const payload = productPayload(req.body, req.file);

    if (!payload.name || !payload.description || Number.isNaN(payload.price)) {
      return res.status(400).json({ success: false, message: "Name, description, and price are required" });
    }

    if (!payload.image) {
      return res.status(400).json({ success: false, message: "Product image is required" });
    }

    payload.slug = await makeUniqueSlug(payload.name);
    const product = await Product.create(payload);

    await createNotification({
      title: "Product created",
      message: `${product.name} is now in the menu.`,
      type: "product",
      product: product._id
    });

    res.status(201).json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function updateProduct(req, res) {
  try {
    const existing = await Product.findById(req.params.id);

    if (!existing) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const payload = productPayload(req.body, req.file);

    if (payload.name) {
      payload.slug = await makeUniqueSlug(payload.name, existing._id);
    }

    if (req.file && existing.image?.publicId) {
      cloudinary.uploader.destroy(existing.image.publicId).catch((error) => {
        console.error("Cloudinary old image delete failed:", error.message);
      });
    }

    const product = await Product.findByIdAndUpdate(existing._id, payload, {
      new: true,
      runValidators: true
    });

    await createNotification({
      title: "Product updated",
      message: `${product.name} was updated.`,
      type: "product",
      product: product._id
    });

    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function deleteProduct(req, res) {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    if (product.image?.publicId) {
      cloudinary.uploader.destroy(product.image.publicId).catch((error) => {
        console.error("Cloudinary image delete failed:", error.message);
      });
    }

    await createNotification({
      title: "Product deleted",
      message: `${product.name} was removed from the menu.`,
      type: "product"
    });

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  getProducts,
  getAdminProducts,
  getProduct,
  getCategories,
  createProduct,
  updateProduct,
  deleteProduct
};
