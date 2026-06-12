const express = require('express');
const Prescription = require('../models/Prescription');
const { auth, adminOnly } = require('../middleware/auth');
const cloudinary = require('../utils/cloudinary');
const upload = require('../utils/upload');

const router = express.Router();


// ===============================
// 🟢 UPLOAD PRESCRIPTION
// ===============================
router.post('/', auth, upload.single('prescription'), async (req, res) => {
  try {
    let imageUrl = req.body.imageUrl;
    let cloudinaryId = null;

    // upload from file
    if (req.file) {
      const result = await cloudinary.uploadImage(req.file.path);
      imageUrl = result.secure_url;
      cloudinaryId = result.public_id;
    }

    if (!imageUrl) {
      return res.status(400).json({
        success: false,
        message: 'Prescription image is required'
      });
    }

    const prescription = await Prescription.create({
      patient: req.user._id,
      imageUrl,
      cloudinaryId,

      doctorName: req.body.doctorName,
      hospital: req.body.hospital,
      prescriptionDate: req.body.prescriptionDate,
      expiryDate: req.body.expiryDate,

      // FIX: ensure array
      medications: req.body.medications
        ? JSON.parse(req.body.medications)
        : [],

      notes: req.body.notes
    });

    res.status(201).json({
      success: true,
      data: prescription
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🔵 GET ALL PRESCRIPTIONS
// ===============================
router.get('/', auth, async (req, res) => {
  try {
    const query =
      req.user.role === 'admin'
        ? {}
        : { patient: req.user._id };

    const { status, page = 1, limit = 10 } = req.query;

    if (status) query.status = status;

    const prescriptions = await Prescription.find(query)
      .populate('patient', 'name phone')
      .populate('verifiedBy', 'name')
      .limit(Number(limit))
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await Prescription.countDocuments(query);

    res.json({
      success: true,
      count: prescriptions.length,
      total: count,
      totalPages: Math.ceil(count / limit),
      currentPage: Number(page),
      data: prescriptions
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟡 GET SINGLE PRESCRIPTION
// ===============================
router.get('/:id', auth, async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('patient', 'name phone address')
      .populate('verifiedBy', 'name');

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    // FIXED AUTH CHECK
    if (
      req.user.role !== 'admin' &&
      prescription.patient.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    res.json({
      success: true,
      data: prescription
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟢 VERIFY PRESCRIPTION (ADMIN)
// ===============================
router.put('/:id/verify', auth, adminOnly, async (req, res) => {
  try {
    const { medications, notes } = req.body;

    const prescription = await Prescription.findByIdAndUpdate(
      req.params.id,
      {
        status: 'verified',
        verifiedBy: req.user._id,
        medications: medications || [],
        notes,
        updatedAt: Date.now()
      },
      { new: true }
    );

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    res.json({
      success: true,
      data: prescription
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🔴 DELETE PRESCRIPTION
// ===============================
router.delete('/:id', auth, async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    // FIXED AUTH CHECK
    if (
      req.user.role !== 'admin' &&
      prescription.patient.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    // delete from cloudinary
    if (prescription.cloudinaryId) {
      await cloudinary.deleteImage(prescription.cloudinaryId);
    }

    await prescription.deleteOne();

    res.json({
      success: true,
      message: 'Prescription deleted'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;