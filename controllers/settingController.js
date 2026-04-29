const Setting = require("../models/Setting");

async function getStoreSettings() {
  let settings = await Setting.findOne({ key: "store" });

  if (!settings) {
    settings = await Setting.create({
      key: "store",
      supportEmail: process.env.EMAIL_USER || ""
    });
  }

  return settings;
}

async function getSettings(req, res) {
  try {
    const settings = await getStoreSettings();
    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function updateSettings(req, res) {
  try {
    const allowed = [
      "storeName",
      "phone",
      "supportEmail",
      "bannerText",
      "storeOpen",
      "deliveryFee",
      "taxRate",
      "minDeliveryAmount",
      "currency",
      "deliveryMinutes"
    ];

    const update = {};
    allowed.forEach((key) => {
      if (req.body[key] !== undefined) {
        update[key] = req.body[key];
      }
    });

    const settings = await Setting.findOneAndUpdate(
      { key: "store" },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = { getStoreSettings, getSettings, updateSettings };
