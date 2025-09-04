const mongoose = require('mongoose');
const mongoosePaginate = require('mongoose-paginate-v2');
const aggregatePaginate = require('mongoose-aggregate-paginate-v2');

// Embedded schemas for nested objects
const MediaSchema = new mongoose.Schema({
  mediaType: {
    type: String,
    enum: ['image', 'video', '3d_model', 'audio'],
    default: 'image'
  },
  sourceUrl: { type: String, required: true },
  altText: String,
  title: String,
  width: Number,
  height: Number,
  fileSize: Number,
  format: String,
  duration: Number,
  thumbnailUrl: String,
  position: { type: Number, default: 0 },
  isFeatured: { type: Boolean, default: false },
  caption: String,
  metadata: mongoose.Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
  createdBy: mongoose.Schema.Types.ObjectId,
  updatedAt: { type: Date, default: Date.now },
  updatedBy: mongoose.Schema.Types.ObjectId,
  deletedAt: Date,
  deletedBy: mongoose.Schema.Types.ObjectId
}, { _id: true });

const VariantSchema = new mongoose.Schema({
  sku: { type: String, sparse: true, unique: true },
  barcode: String,
  variantTitle: String,
  
  // Options - more flexible in MongoDB
  options: [{
    name: String,    // e.g., 'Size', 'Color', 'Material'
    value: String    // e.g., 'Large', 'Blue', 'Cotton'
  }],
  
  // Pricing
  price: { 
    type: Number, 
    required: true,
    min: 0.01 
  },
  compareAtPrice: { 
    type: Number,
    min: 0.01
  },
  costPerItem: { 
    type: Number,
    min: 0 
  },
  profitMargin: Number,
  
  // Inventory - embedded for simplicity
  inventory: {
    quantity: { type: Number, default: 0 },
    policy: { 
      type: String, 
      enum: ['deny', 'continue'], 
      default: 'deny' 
    },
    tracked: { type: Boolean, default: true },
    lowStockThreshold: { type: Number, default: 10 },
    locations: mongoose.Schema.Types.Mixed // {locationId: quantity}
  },
  
  // Physical Properties
  dimensions: {
    weight: Number,
    length: Number,
    width: Number,
    height: Number,
    volume: Number,
    weightUnit: { 
      type: String, 
      enum: ['kg', 'g', 'lb', 'oz'], 
      default: 'g' 
    },
    dimensionUnit: { 
      type: String, 
      enum: ['cm', 'mm', 'in', 'ft'], 
      default: 'cm' 
    }
  },
  
  // Tax & Fulfillment
  tax: {
    taxable: { type: Boolean, default: true },
    taxCode: String
  },
  fulfillmentService: { type: String, default: 'manual' },
  requiresShipping: { type: Boolean, default: true },
  
  // Availability
  availability: {
    available: { type: Boolean, default: true },
    availableDate: Date,
    discontinueDate: Date
  },
  
  // Advanced Features
  isDefault: { type: Boolean, default: false },
  sortOrder: { type: Number, default: 0 },
  variantImageIds: [mongoose.Schema.Types.ObjectId],
  
  // Media specific to this variant
  media: [MediaSchema],
  
  // Custom attributes for this variant
  customAttributes: [{
    namespace: { type: String, required: true },
    key: { type: String, required: true },
    value: mongoose.Schema.Types.Mixed,
    valueType: {
      type: String,
      enum: ['string', 'integer', 'decimal', 'boolean', 'date', 'json', 'url'],
      default: 'string'
    },
    isPublic: { type: Boolean, default: false },
    description: String
  }],
  
  // Audit Trail
  createdAt: { type: Date, default: Date.now },
  createdBy: mongoose.Schema.Types.ObjectId,
  updatedAt: { type: Date, default: Date.now },
  updatedBy: mongoose.Schema.Types.ObjectId,
  deletedAt: Date,
  deletedBy: mongoose.Schema.Types.ObjectId
}, { _id: true });

const ReviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  variantId: mongoose.Schema.Types.ObjectId,
  
  // Review Content
  rating: { 
    type: Number, 
    required: true,
    min: 1, 
    max: 5 
  },
  title: String,
  content: String,
  
  // Media
  reviewImages: [String],
  reviewVideos: [String],
  
  // Verification & Status
  verifiedPurchase: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  moderationNotes: String,
  
  // Helpfulness
  helpfulCount: { type: Number, default: 0 },
  unhelpfulCount: { type: Number, default: 0 },
  
  // Audit Trail
  createdAt: { type: Date, default: Date.now },
  createdBy: mongoose.Schema.Types.ObjectId,
  updatedAt: { type: Date, default: Date.now },
  updatedBy: mongoose.Schema.Types.ObjectId,
  deletedAt: Date,
  deletedBy: mongoose.Schema.Types.ObjectId
}, { _id: true });

const RelationSchema = new mongoose.Schema({
  relatedProductId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Product',
    required: true 
  },
  relationType: {
    type: String,
    enum: ['cross_sell', 'up_sell', 'bundle', 'alternative', 'accessory', 'replacement_part'],
    required: true
  },
  strength: { type: Number, default: 1.00, min: 0, max: 1 },
  isBidirectional: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  createdBy: mongoose.Schema.Types.ObjectId
}, { _id: true });

const BundleComponentSchema = new mongoose.Schema({
  componentProductId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Product',
    required: true 
  },
  componentVariantId: mongoose.Schema.Types.ObjectId,
  quantity: { type: Number, default: 1 },
  discountPercentage: { type: Number, default: 0.00 },
  isRequired: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  createdBy: mongoose.Schema.Types.ObjectId
}, { _id: true });

// Main Product Schema
const ProductSchema = new mongoose.Schema({
  slug: { 
    type: String, 
    required: true, 
    unique: true,
    lowercase: true,
    trim: true
  },
  title: { 
    type: String, 
    required: true,
    trim: true,
    maxlength: 255
  },
  bodyHtml: String,
  vendor: String,
  productType: String,
  tags: [String],
  status: {
    type: String,
    enum: ['active', 'draft', 'archived'],
    default: 'draft'
  },
  publishedAt: Date,
  templateSuffix: String,
  isGiftCard: { type: Boolean, default: false },
  
  // SEO & Marketing
  seo: {
    title: { type: String, maxlength: 70 },
    description: { type: String, maxlength: 160 },
    keywords: [String]
  },
  
  // Organization
  organization: {
    categoryId: mongoose.Schema.Types.ObjectId,
    brandId: mongoose.Schema.Types.ObjectId,
    supplierId: mongoose.Schema.Types.ObjectId
  },
  
  // Pricing (product level - might be overridden by variants)
  pricing: {
    basePrice: { type: Number, min: 0.01 },
    compareAtPrice: { type: Number, min: 0.01 },
    costPrice: { type: Number, min: 0 },
    profitMargin: Number
  },
  
  // Compliance & Safety
  compliance: {
    ageGroup: {
      type: String,
      enum: ['newborn', 'infant', 'toddler', 'kids', 'adult']
    },
    gender: {
      type: String,
      enum: ['unisex', 'men', 'women', 'boys', 'girls']
    },
    materialComposition: String,
    careInstructions: String,
    safetyWarnings: String,
    certifications: [String]
  },
  
  // Sustainability
  sustainability: {
    carbonFootprint: Number, // kg CO2
    recyclable: { type: Boolean, default: false },
    biodegradable: { type: Boolean, default: false },
    packagingType: String
  },
  
  // Advanced Features
  features: {
    isCustomizable: { type: Boolean, default: false },
    customizationOptions: mongoose.Schema.Types.Mixed,
    isSubscriptionEligible: { type: Boolean, default: false },
    subscriptionIntervals: [String]
  },
  
  // Analytics - embedded for performance
  analytics: {
    viewCount: { type: Number, default: 0 },
    favoriteCount: { type: Number, default: 0 },
    conversionRate: Number,
    
    // Cached review statistics for performance
    reviewStats: {
      averageRating: Number,
      totalReviews: { type: Number, default: 0 },
      ratingDistribution: {
        five: { type: Number, default: 0 },
        four: { type: Number, default: 0 },
        three: { type: Number, default: 0 },
        two: { type: Number, default: 0 },
        one: { type: Number, default: 0 }
      },
      lastCalculated: Date
    }
  },
  
  // Embedded Collections for Performance
  variants: [VariantSchema],
  media: [MediaSchema],
  reviews: [ReviewSchema],
  relations: [RelationSchema],
  bundleComponents: [BundleComponentSchema],
  
  // Collections this product belongs to
  collections: [{
    collectionId: mongoose.Schema.Types.ObjectId,
    position: { type: Number, default: 0 },
    featuredInCollection: { type: Boolean, default: false },
    addedAt: { type: Date, default: Date.now },
    addedBy: mongoose.Schema.Types.ObjectId
  }],
  
  // Custom Attributes (flexible key-value pairs)
  customAttributes: [{
    namespace: { type: String, required: true },
    key: { type: String, required: true },
    value: mongoose.Schema.Types.Mixed,
    valueType: {
      type: String,
      enum: ['string', 'integer', 'decimal', 'boolean', 'date', 'json', 'url'],
      default: 'string'
    },
    isPublic: { type: Boolean, default: false },
    description: String
  }],
  
  // AI/ML Generated Data
  intelligence: {
    aiTitleSuggestions: [String],
    aiDescription: String,
    aiTags: [String],
    aiCategorySuggestions: [String],
    
    // Performance Predictions
    demandForecast: mongoose.Schema.Types.Mixed,
    priceOptimization: mongoose.Schema.Types.Mixed,
    seasonalityPattern: mongoose.Schema.Types.Mixed,
    
    // Content Analysis
    contentScore: Number,  // 0-1
    seoScore: Number,      // 0-1
    conversionPotential: Number,  // 0-1
    
    // Visual Analysis
    dominantColors: [String],
    styleTags: [String],
    visualSimilarityHash: String,
    
    lastAnalyzed: Date
  },
  
  // Multi-market data
  marketData: [{
    marketCode: String,        // Country/Region code
    localTitle: String,
    localDescription: String,
    localRegulations: String,
    marketPrice: Number,
    marketCurrency: String,
    isAvailable: { type: Boolean, default: true },
    importDuties: Number,
    shippingRestrictions: String
  }],
  
  // Multi-currency pricing
  currencyPrices: [{
    currencyCode: String,      // ISO 4217
    price: Number,
    compareAtPrice: Number,
    costPrice: Number,
    autoConvert: { type: Boolean, default: false },
    lastUpdated: { type: Date, default: Date.now }
  }],
  
  // Audit Trail
  createdAt: { type: Date, default: Date.now },
  createdBy: mongoose.Schema.Types.ObjectId,
  updatedAt: { type: Date, default: Date.now },
  updatedBy: mongoose.Schema.Types.ObjectId,
  deletedAt: Date,
  deletedBy: mongoose.Schema.Types.ObjectId
}, {
  timestamps: true,
  // Enable virtuals in JSON output
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
ProductSchema.index({ slug: 1 });
ProductSchema.index({ status: 1, publishedAt: -1 });
ProductSchema.index({ vendor: 1, productType: 1 });
ProductSchema.index({ tags: 1 });
ProductSchema.index({ 'variants.sku': 1 });
ProductSchema.index({ 'variants.barcode': 1 });
ProductSchema.index({ createdAt: -1 });
ProductSchema.index({ updatedAt: -1 });

// Text search index
ProductSchema.index({
  title: 'text',
  bodyHtml: 'text',
  vendor: 'text',
  productType: 'text',
  tags: 'text',
  'variants.variantTitle': 'text'
}, {
  weights: {
    title: 10,
    tags: 5,
    vendor: 3,
    productType: 3,
    bodyHtml: 1,
    'variants.variantTitle': 2
  }
});

// Virtual for active variants
ProductSchema.virtual('activeVariants').get(function() {
  return this.variants.filter(variant => 
    !variant.deletedAt && variant.availability.available
  );
});

// Virtual for featured media
ProductSchema.virtual('featuredMedia').get(function() {
  return this.media.find(media => 
    !media.deletedAt && media.isFeatured
  ) || this.media.find(media => !media.deletedAt);
});

// Virtual for price range
ProductSchema.virtual('priceRange').get(function() {
  const activePrices = this.activeVariants.map(v => v.price);
  if (activePrices.length === 0) return null;
  
  return {
    min: Math.min(...activePrices),
    max: Math.max(...activePrices)
  };
});

// Pre-save middleware to update timestamps and calculate stats
ProductSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // Recalculate review statistics
  if (this.reviews && this.reviews.length > 0) {
    const approvedReviews = this.reviews.filter(r => 
      r.status === 'approved' && !r.deletedAt
    );
    
    if (approvedReviews.length > 0) {
      const totalRating = approvedReviews.reduce((sum, r) => sum + r.rating, 0);
      this.analytics.reviewStats.averageRating = totalRating / approvedReviews.length;
      this.analytics.reviewStats.totalReviews = approvedReviews.length;
      
      // Update rating distribution
      const distribution = { five: 0, four: 0, three: 0, two: 0, one: 0 };
      approvedReviews.forEach(review => {
        const rating = review.rating;
        if (rating === 5) distribution.five++;
        else if (rating === 4) distribution.four++;
        else if (rating === 3) distribution.three++;
        else if (rating === 2) distribution.two++;
        else if (rating === 1) distribution.one++;
      });
      
      this.analytics.reviewStats.ratingDistribution = distribution;
      this.analytics.reviewStats.lastCalculated = new Date();
    }
  }
  
  next();
});

// Add pagination plugins
ProductSchema.plugin(mongoosePaginate);
ProductSchema.plugin(aggregatePaginate);

// Methods
ProductSchema.methods.addVariant = function(variantData) {
  this.variants.push({
    ...variantData,
    createdAt: new Date(),
    updatedAt: new Date()
  });
  return this.save();
};

ProductSchema.methods.softDelete = function(userId) {
  this.deletedAt = new Date();
  this.deletedBy = userId;
  return this.save();
};

ProductSchema.methods.restore = function() {
  this.deletedAt = undefined;
  this.deletedBy = undefined;
  return this.save();
};

// Static methods
ProductSchema.statics.findActive = function() {
  return this.find({ 
    status: 'active', 
    deletedAt: { $exists: false }
  });
};

ProductSchema.statics.searchProducts = function(query, options = {}) {
  const {
    filters = {},
    sort = { createdAt: -1 },
    page = 1,
    limit = 10
  } = options;
  
  let searchQuery = { deletedAt: { $exists: false } };
  
  if (query) {
    searchQuery.$text = { $search: query };
  }
  
  // Apply filters
  if (filters.status) searchQuery.status = filters.status;
  if (filters.vendor) searchQuery.vendor = new RegExp(filters.vendor, 'i');
  if (filters.productType) searchQuery.productType = new RegExp(filters.productType, 'i');
  if (filters.tags && filters.tags.length > 0) {
    searchQuery.tags = { $in: filters.tags };
  }
  if (filters.priceRange) {
    searchQuery['variants.price'] = {
      $gte: filters.priceRange.min,
      $lte: filters.priceRange.max
    };
  }
  
  return this.paginate(searchQuery, {
    page,
    limit,
    sort: query ? { score: { $meta: 'textScore' }, ...sort } : sort,
    populate: [
      {
        path: 'variants',
        match: { deletedAt: { $exists: false } }
      }
    ]
  });
};

module.exports = mongoose.model('Product', ProductSchema);