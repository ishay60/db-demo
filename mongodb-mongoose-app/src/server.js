const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { Product, InventoryHistory } = require('./models');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Product Routes
app.get('/api/products', async (req, res) => {
  try {
    const { 
      status, 
      vendor, 
      productType, 
      tags,
      page = 1, 
      limit = 10,
      sort = 'createdAt',
      order = 'desc'
    } = req.query;

    const filters = { deletedAt: { $exists: false } };
    
    if (status) filters.status = status;
    if (vendor) filters.vendor = new RegExp(vendor, 'i');
    if (productType) filters.productType = new RegExp(productType, 'i');
    if (tags) filters.tags = { $in: tags.split(',') };

    const sortObj = {};
    sortObj[sort] = order === 'desc' ? -1 : 1;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: sortObj,
      lean: false // Return full mongoose documents for virtuals
    };

    const result = await Product.paginate(filters, options);
    
    // Add computed fields using virtuals
    const productsWithStats = result.docs.map(product => ({
      ...product.toJSON(),
      activeVariantsCount: product.activeVariants.length,
      priceRange: product.priceRange,
      featuredImage: product.featuredMedia
    }));

    res.json({
      products: productsWithStats,
      totalPages: result.totalPages,
      currentPage: result.page,
      totalProducts: result.totalDocs,
      hasNext: result.hasNextPage,
      hasPrev: result.hasPrevPage
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const product = await Product.findOne({ 
      _id: id, 
      deletedAt: { $exists: false } 
    });

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Filter out soft-deleted nested documents
    const cleanProduct = product.toJSON();
    cleanProduct.variants = cleanProduct.variants.filter(v => !v.deletedAt);
    cleanProduct.media = cleanProduct.media.filter(m => !m.deletedAt);
    cleanProduct.reviews = cleanProduct.reviews.filter(r => !r.deletedAt && r.status === 'approved');

    res.json(cleanProduct);
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const productData = {
      ...req.body,
      createdBy: req.headers['user-id'] || null,
      updatedBy: req.headers['user-id'] || null
    };

    const product = new Product(productData);
    await product.save();

    res.status(201).json(product.toJSON());
  } catch (error) {
    console.error('Error creating product:', error);
    if (error.name === 'ValidationError') {
      res.status(400).json({ error: error.message });
    } else if (error.code === 11000) {
      res.status(409).json({ error: 'Product with this slug already exists' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = {
      ...req.body,
      updatedBy: req.headers['user-id'] || null,
      updatedAt: new Date()
    };

    const product = await Product.findOneAndUpdate(
      { _id: id, deletedAt: { $exists: false } },
      updateData,
      { new: true, runValidators: true }
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(product.toJSON());
  } catch (error) {
    console.error('Error updating product:', error);
    if (error.name === 'ValidationError') {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Soft delete using the method
    await product.softDelete(req.headers['user-id'] || null);

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Variant Routes
app.post('/api/products/:productId/variants', async (req, res) => {
  try {
    const { productId } = req.params;
    const variantData = {
      ...req.body,
      createdBy: req.headers['user-id'] || null,
      updatedBy: req.headers['user-id'] || null
    };

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    await product.addVariant(variantData);
    
    const newVariant = product.variants[product.variants.length - 1];
    res.status(201).json(newVariant);
  } catch (error) {
    console.error('Error creating variant:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/variants/:productId/:variantId/inventory', async (req, res) => {
  try {
    const { productId, variantId } = req.params;
    const { quantityChange, reason, changeType } = req.body;
    
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const variant = product.variants.id(variantId);
    if (!variant) {
      return res.status(404).json({ error: 'Variant not found' });
    }

    const oldQuantity = variant.inventory.quantity;
    const newQuantity = oldQuantity + quantityChange;
    
    // Update variant inventory
    variant.inventory.quantity = newQuantity;
    variant.updatedBy = req.headers['user-id'] || null;
    variant.updatedAt = new Date();
    
    // Create inventory history record
    const historyRecord = new InventoryHistory({
      productId,
      variantId,
      changeType: changeType || 'adjustment',
      quantityChange,
      quantityBefore: oldQuantity,
      quantityAfter: newQuantity,
      reason,
      userId: req.headers['user-id'] || null
    });

    // Save both using transaction simulation (save product first, then history)
    await product.save();
    await historyRecord.save();

    res.json({
      variant: variant.toJSON(),
      inventoryHistory: historyRecord.toJSON()
    });
  } catch (error) {
    console.error('Error updating inventory:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Search endpoint leveraging MongoDB's text search
app.get('/api/products/search', async (req, res) => {
  try {
    const { 
      q, 
      filters = '{}',
      page = 1,
      limit = 20,
      sort = 'relevance'
    } = req.query;
    
    const parsedFilters = JSON.parse(filters);
    
    const searchOptions = {
      filters: parsedFilters,
      page: parseInt(page),
      limit: parseInt(limit)
    };

    // Use the static method for search
    const result = await Product.searchProducts(q, searchOptions);
    
    res.json({
      products: result.docs.map(p => ({
        ...p.toJSON(),
        priceRange: p.priceRange,
        featuredImage: p.featuredMedia
      })),
      totalPages: result.totalPages,
      currentPage: result.page,
      totalProducts: result.totalDocs,
      hasNext: result.hasNextPage,
      hasPrev: result.hasPrevPage
    });
  } catch (error) {
    console.error('Error searching products:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Advanced aggregation endpoint
app.get('/api/analytics/products', async (req, res) => {
  try {
    const pipeline = [
      // Match non-deleted products
      { $match: { deletedAt: { $exists: false } } },
      
      // Group for basic statistics
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          activeProducts: { 
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } 
          },
          averagePrice: { 
            $avg: { $avg: '$variants.price' } 
          },
          totalVariants: { 
            $sum: { $size: { $ifNull: ['$variants', []] } } 
          },
          totalReviews: {
            $sum: { $size: { $ifNull: ['$reviews', []] } }
          },
          averageRating: {
            $avg: '$analytics.reviewStats.averageRating'
          }
        }
      }
    ];

    const [stats] = await Product.aggregate(pipeline);
    
    // Get top vendors
    const vendorStats = await Product.aggregate([
      { $match: { deletedAt: { $exists: false }, vendor: { $ne: null } } },
      { $group: { _id: '$vendor', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Get inventory status
    const inventoryStats = await Product.aggregate([
      { $match: { deletedAt: { $exists: false } } },
      { $unwind: '$variants' },
      {
        $group: {
          _id: null,
          inStock: { 
            $sum: { 
              $cond: [{ $gt: ['$variants.inventory.quantity', 0] }, 1, 0] 
            } 
          },
          lowStock: { 
            $sum: { 
              $cond: [
                { 
                  $and: [
                    { $gt: ['$variants.inventory.quantity', 0] },
                    { $lte: ['$variants.inventory.quantity', '$variants.inventory.lowStockThreshold'] }
                  ]
                }, 
                1, 
                0
              ] 
            } 
          },
          outOfStock: { 
            $sum: { 
              $cond: [{ $eq: ['$variants.inventory.quantity', 0] }, 1, 0] 
            } 
          }
        }
      }
    ]);

    res.json({
      ...stats,
      topVendors: vendorStats,
      inventoryStatus: inventoryStats[0] || { inStock: 0, lowStock: 0, outOfStock: 0 }
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get inventory history
app.get('/api/inventory/history/:variantId', async (req, res) => {
  try {
    const { variantId } = req.params;
    const { limit = 50 } = req.query;
    
    const history = await InventoryHistory.getVariantHistory(variantId, parseInt(limit));
    res.json(history);
  } catch (error) {
    console.error('Error fetching inventory history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Bulk operations endpoint
app.post('/api/products/bulk', async (req, res) => {
  try {
    const { operation, products, filters } = req.body;
    
    switch (operation) {
      case 'update_status':
        const { status } = req.body;
        let query = {};
        
        if (products && products.length > 0) {
          query._id = { $in: products };
        } else if (filters) {
          query = { ...filters, deletedAt: { $exists: false } };
        }
        
        const updateResult = await Product.updateMany(
          query,
          { 
            status, 
            updatedAt: new Date(),
            updatedBy: req.headers['user-id'] || null
          }
        );
        
        res.json({
          message: `Updated ${updateResult.modifiedCount} products`,
          modifiedCount: updateResult.modifiedCount
        });
        break;
        
      case 'bulk_delete':
        const deleteQuery = products && products.length > 0 
          ? { _id: { $in: products } }
          : filters || {};
        
        const deleteResult = await Product.updateMany(
          { ...deleteQuery, deletedAt: { $exists: false } },
          { 
            deletedAt: new Date(),
            deletedBy: req.headers['user-id'] || null
          }
        );
        
        res.json({
          message: `Deleted ${deleteResult.modifiedCount} products`,
          deletedCount: deleteResult.modifiedCount
        });
        break;
        
      default:
        res.status(400).json({ error: 'Invalid bulk operation' });
    }
  } catch (error) {
    console.error('Error in bulk operation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    database: 'MongoDB + Mongoose',
    connection: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  process.exit();
});

app.listen(PORT, () => {
  console.log(`MongoDB + Mongoose server running on port ${PORT}`);
});