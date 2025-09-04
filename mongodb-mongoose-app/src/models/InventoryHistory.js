const mongoose = require('mongoose');

const InventoryHistorySchema = new mongoose.Schema({
  productId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Product',
    required: true 
  },
  variantId: { 
    type: mongoose.Schema.Types.ObjectId,
    required: true 
  },
  locationId: mongoose.Schema.Types.ObjectId,
  
  // Change Details
  changeType: {
    type: String,
    enum: ['adjustment', 'sale', 'return', 'transfer', 'damaged', 'found', 'restock'],
    required: true
  },
  quantityChange: { 
    type: Number, 
    required: true 
  }, // Can be negative
  quantityBefore: { 
    type: Number, 
    required: true 
  },
  quantityAfter: { 
    type: Number, 
    required: true 
  },
  
  // Context
  reason: String,
  referenceId: mongoose.Schema.Types.ObjectId, // Order ID, Transfer ID, etc.
  referenceType: String, // 'order', 'transfer', 'manual_adjustment'
  
  // Additional metadata
  metadata: mongoose.Schema.Types.Mixed,
  
  // User & Timestamps
  userId: mongoose.Schema.Types.ObjectId,
  createdAt: { type: Date, default: Date.now }
}, {
  timestamps: { createdAt: true, updatedAt: false } // Only track creation time
});

// Indexes
InventoryHistorySchema.index({ productId: 1, variantId: 1, createdAt: -1 });
InventoryHistorySchema.index({ changeType: 1, createdAt: -1 });
InventoryHistorySchema.index({ userId: 1, createdAt: -1 });
InventoryHistorySchema.index({ referenceId: 1, referenceType: 1 });

// Static methods
InventoryHistorySchema.statics.getVariantHistory = function(variantId, limit = 50) {
  return this.find({ variantId })
    .sort({ createdAt: -1 })
    .limit(limit);
};

InventoryHistorySchema.statics.getInventoryReport = function(startDate, endDate, filters = {}) {
  const matchStage = {
    createdAt: { $gte: startDate, $lte: endDate }
  };
  
  if (filters.changeType) {
    matchStage.changeType = filters.changeType;
  }
  if (filters.locationId) {
    matchStage.locationId = filters.locationId;
  }
  
  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: {
          productId: '$productId',
          variantId: '$variantId',
          changeType: '$changeType'
        },
        totalQuantityChange: { $sum: '$quantityChange' },
        transactionCount: { $sum: 1 },
        lastUpdate: { $max: '$createdAt' }
      }
    },
    {
      $lookup: {
        from: 'products',
        localField: '_id.productId',
        foreignField: '_id',
        as: 'product'
      }
    },
    { $unwind: '$product' },
    {
      $project: {
        productTitle: '$product.title',
        changeType: '$_id.changeType',
        totalQuantityChange: 1,
        transactionCount: 1,
        lastUpdate: 1
      }
    },
    { $sort: { lastUpdate: -1 } }
  ]);
};

module.exports = mongoose.model('InventoryHistory', InventoryHistorySchema);