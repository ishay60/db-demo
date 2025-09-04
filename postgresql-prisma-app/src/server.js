const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Product Routes
app.get('/api/products', async (req, res) => {
  try {
    const { 
      status, 
      vendor, 
      productType, 
      tags,
      skip = 0, 
      take = 10 
    } = req.query;

    const where = {};
    
    if (status) where.status = status.toUpperCase();
    if (vendor) where.vendor = { contains: vendor, mode: 'insensitive' };
    if (productType) where.productType = { contains: productType, mode: 'insensitive' };
    if (tags) where.tags = { hasSome: tags.split(',') };

    const products = await prisma.product.findMany({
      where,
      include: {
        variants: {
          where: { deletedAt: null },
          orderBy: { sortOrder: 'asc' }
        },
        media: {
          where: { deletedAt: null },
          orderBy: { position: 'asc' }
        },
        reviews: {
          where: { 
            deletedAt: null,
            status: 'APPROVED'
          },
          select: {
            id: true,
            rating: true,
            title: true,
            createdAt: true
          }
        }
      },
      skip: parseInt(skip),
      take: parseInt(take),
      orderBy: { createdAt: 'desc' }
    });

    // Calculate review statistics
    const productsWithStats = products.map(product => ({
      ...product,
      reviewStats: {
        averageRating: product.reviews.length > 0 
          ? product.reviews.reduce((sum, review) => sum + review.rating, 0) / product.reviews.length
          : null,
        totalReviews: product.reviews.length
      }
    }));

    res.json(productsWithStats);
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        variants: {
          where: { deletedAt: null },
          include: {
            media: {
              where: { deletedAt: null },
              orderBy: { position: 'asc' }
            },
            inventoryHistory: {
              orderBy: { createdAt: 'desc' },
              take: 10
            }
          },
          orderBy: { sortOrder: 'asc' }
        },
        media: {
          where: { deletedAt: null },
          orderBy: { position: 'asc' }
        },
        reviews: {
          where: { 
            deletedAt: null,
            status: 'APPROVED'
          },
          orderBy: { createdAt: 'desc' }
        },
        attributes: {
          where: { deletedAt: null, isPublic: true }
        },
        relationsFrom: {
          where: { deletedAt: null },
          include: {
            relatedProduct: {
              select: {
                id: true,
                slug: true,
                title: true,
                basePrice: true
              }
            }
          }
        }
      }
    });

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(product);
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const productData = req.body;
    
    const product = await prisma.product.create({
      data: {
        ...productData,
        createdBy: req.headers['user-id'] || null,
        updatedBy: req.headers['user-id'] || null
      },
      include: {
        variants: true,
        media: true
      }
    });

    res.status(201).json(product);
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const productData = req.body;
    
    const product = await prisma.product.update({
      where: { id },
      data: {
        ...productData,
        updatedBy: req.headers['user-id'] || null
      },
      include: {
        variants: true,
        media: true
      }
    });

    res.json(product);
  } catch (error) {
    console.error('Error updating product:', error);
    if (error.code === 'P2025') {
      res.status(404).json({ error: 'Product not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Soft delete
    const product = await prisma.product.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: req.headers['user-id'] || null
      }
    });

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Error deleting product:', error);
    if (error.code === 'P2025') {
      res.status(404).json({ error: 'Product not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// Variant Routes
app.post('/api/products/:productId/variants', async (req, res) => {
  try {
    const { productId } = req.params;
    const variantData = req.body;
    
    const variant = await prisma.productVariant.create({
      data: {
        ...variantData,
        productId,
        createdBy: req.headers['user-id'] || null,
        updatedBy: req.headers['user-id'] || null
      }
    });

    res.status(201).json(variant);
  } catch (error) {
    console.error('Error creating variant:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/variants/:id/inventory', async (req, res) => {
  try {
    const { id } = req.params;
    const { quantityChange, reason, changeType } = req.body;
    
    const variant = await prisma.productVariant.findUnique({
      where: { id },
      select: { inventoryQuantity: true }
    });

    if (!variant) {
      return res.status(404).json({ error: 'Variant not found' });
    }

    const newQuantity = variant.inventoryQuantity + quantityChange;
    
    // Start transaction
    const result = await prisma.$transaction([
      prisma.productVariant.update({
        where: { id },
        data: { 
          inventoryQuantity: newQuantity,
          updatedBy: req.headers['user-id'] || null
        }
      }),
      prisma.inventoryHistory.create({
        data: {
          variantId: id,
          changeType: changeType || 'ADJUSTMENT',
          quantityChange,
          quantityBefore: variant.inventoryQuantity,
          quantityAfter: newQuantity,
          reason,
          userId: req.headers['user-id'] || null
        }
      })
    ]);

    res.json(result[0]);
  } catch (error) {
    console.error('Error updating inventory:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Search endpoint with complex SQL queries
app.get('/api/products/search', async (req, res) => {
  try {
    const { q, filters } = req.query;
    
    let where = {};
    
    if (q) {
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { bodyHtml: { contains: q, mode: 'insensitive' } },
        { tags: { hasSome: [q] } },
        { variants: { 
          some: { 
            sku: { contains: q, mode: 'insensitive' }
          }
        }}
      ];
    }
    
    if (filters) {
      const filterObj = JSON.parse(filters);
      if (filterObj.priceRange) {
        where.variants = {
          some: {
            price: {
              gte: filterObj.priceRange.min,
              lte: filterObj.priceRange.max
            }
          }
        };
      }
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        variants: {
          where: { available: true },
          orderBy: { price: 'asc' },
          take: 1
        },
        media: {
          where: { isFeatured: true },
          take: 1
        }
      },
      take: 20
    });

    res.json(products);
  } catch (error) {
    console.error('Error searching products:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Analytics endpoint
app.get('/api/analytics/products', async (req, res) => {
  try {
    const stats = await prisma.$transaction([
      prisma.product.count(),
      prisma.product.count({ where: { status: 'ACTIVE' } }),
      prisma.productVariant.count({ where: { inventoryQuantity: { gt: 0 } } }),
      prisma.productReview.aggregate({
        _avg: { rating: true },
        _count: { rating: true }
      })
    ]);

    res.json({
      totalProducts: stats[0],
      activeProducts: stats[1],
      inStockVariants: stats[2],
      averageRating: stats[3]._avg.rating,
      totalReviews: stats[3]._count.rating
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', database: 'PostgreSQL + Prisma' });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit();
});

app.listen(PORT, () => {
  console.log(`PostgreSQL + Prisma server running on port ${PORT}`);
});