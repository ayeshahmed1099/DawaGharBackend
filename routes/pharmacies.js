const express = require('express');
const Pharmacy = require('../models/Pharmacy');
const { auth, adminOnly } = require('../middleware/auth');

const router = express.Router();


// ===============================
// 🟢 GET ALL PHARMACIES (PUBLIC)
// ===============================
router.get('/', async (req, res) => {
  try {
    const { city, isVerified, page = 1, limit = 20 } = req.query;

    const query = { isActive: true };

    if (city) {
      query['address.city'] = {
        $regex: city,
        $options: 'i'
      };
    }

    if (isVerified !== undefined) {
      query.isVerified = isVerified === 'true';
    }

    const pharmacies = await Pharmacy.find(query)
      .limit(Number(limit))
      .skip((page - 1) * limit)
      .sort({ rating: -1, createdAt: -1 });

    const count = await Pharmacy.countDocuments(query);

    res.json({
      success: true,
      count: pharmacies.length,
      total: count,
      totalPages: Math.ceil(count / limit),
      currentPage: Number(page),
      data: pharmacies
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🔵 GET SINGLE PHARMACY
// ===============================
router.get('/:id', async (req, res) => {
  try {
    const pharmacy = await Pharmacy.findById(req.params.id);

    if (!pharmacy) {
      return res.status(404).json({
        success: false,
        message: 'Pharmacy not found'
      });
    }

    res.json({
      success: true,
      data: pharmacy
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟣 CREATE PHARMACY (ADMIN ONLY)
// ===============================
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    const pharmacy = await Pharmacy.create(req.body);

    res.status(201).json({
      success: true,
      data: pharmacy
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟡 UPDATE PHARMACY
// ===============================
router.put('/:id', auth, async (req, res) => {
  try {
    const pharmacy = await Pharmacy.findById(req.params.id);

    if (!pharmacy) {
      return res.status(404).json({
        success: false,
        message: 'Pharmacy not found'
      });
    }

    // FIX: owner check (safe null handling)
    if (
      req.user.role !== 'admin' &&
      (!pharmacy.owner || pharmacy.owner.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    const updated = await Pharmacy.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updatedAt: Date.now() },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      data: updated
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟢 VERIFY PHARMACY (ADMIN ONLY)
// ===============================
router.put('/:id/verify', auth, adminOnly, async (req, res) => {
  try {
    const pharmacy = await Pharmacy.findByIdAndUpdate(
      req.params.id,
      {
        isVerified: true,
        updatedAt: Date.now()
      },
      { new: true }
    );

    if (!pharmacy) {
      return res.status(404).json({
        success: false,
        message: 'Pharmacy not found'
      });
    }

    res.json({
      success: true,
      data: pharmacy
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;