# Product Schema - Comprehensive Data Structure

## 📋 Overview

This comprehensive product schema is designed for maximum flexibility, import/export compatibility, and future extensibility. Inspired by modern e-commerce platforms and import/export tools like Matrixify, this schema supports complex product hierarchies, variants, media management, and advanced e-commerce features.

## 🏗️ Schema Architecture

### Database Tables Structure

```sql
-- Main Products Table
products (
  id                    UUID PRIMARY KEY,
  slug                  VARCHAR(255) UNIQUE NOT NULL, -- URL-friendly identifier
  title                 VARCHAR(255) NOT NULL,
  body_html            TEXT,
  vendor               VARCHAR(255),
  product_type         VARCHAR(255),
  tags                 TEXT[], -- JSON array of strings
  status               ENUM('active', 'draft', 'archived') DEFAULT 'draft',
  published_at         TIMESTAMP,  --Changes Whenever Active is setted 
  template_suffix      VARCHAR(100),
  is_gift_card         BOOLEAN DEFAULT false,

  -- SEO & Marketing
  seo_title           VARCHAR(255),
  seo_description     TEXT,
  search_keywords     TEXT[],

  -- Organization
  category_id         UUID,
  brand_id            UUID,
  supplier_id         UUID,

  -- Pricing ??????? THIS ENTIRE SECTION SHOULD BE MOVED UNTO THE VARIANTS SECTION 
  base_price          DECIMAL(10,2) CHECK (base_price >= 0.01 OR base_price IS NULL),
  compare_at_price    DECIMAL(10,2) CHECK (compare_at_price >= 0.01 OR compare_at_price IS NULL),
  cost_price          DECIMAL(10,2) CHECK (cost_price >= 0.00 OR cost_price IS NULL), -- Cost can be 0
  profit_margin       DECIMAL(5,2),

  -- Physical Properties
  weight_unit         ENUM('kg', 'g', 'lb', 'oz') DEFAULT 'g',
  dimension_unit      ENUM('cm', 'mm', 'in', 'ft') DEFAULT 'cm',

  -- Compliance & Safety
  age_group           ENUM('newborn', 'infant', 'toddler', 'kids', 'adult'),
  gender              ENUM('unisex', 'men', 'women', 'boys', 'girls'),
  material_composition TEXT,
  care_instructions   TEXT,
  safety_warnings     TEXT,
  certifications      TEXT[], -- ['organic', 'fair_trade', 'ce_marked']

  -- Sustainability
  carbon_footprint    DECIMAL(8,2), -- kg CO2
  recyclable          BOOLEAN DEFAULT false,
  biodegradable       BOOLEAN DEFAULT false,
  packaging_type      VARCHAR(100),

  -- Advanced Features
  is_customizable     BOOLEAN DEFAULT false,
  customization_options JSONB,
  is_subscription_eligible BOOLEAN DEFAULT false,
  subscription_intervals TEXT[], -- ['weekly', 'monthly', 'quarterly']

  -- Analytics
  view_count          INTEGER DEFAULT 0,
  favorite_count      INTEGER DEFAULT 0,
  conversion_rate     DECIMAL(5,2),

  -- Timestamps & Audit Trail // Figure out if this is necassery {created_at,updated_at fields}
  created_at          TIMESTAMP DEFAULT NOW(),
  created_by          UUID, -- User who created the record
  updated_at          TIMESTAMP DEFAULT NOW(),
  updated_by          UUID, -- User who last updated the record
  deleted_at          TIMESTAMP NULL,
  deleted_by          UUID  -- User who soft-deleted the record
);

-- Product Variants Table
product_variants ( 
  id                  UUID PRIMARY KEY,
  product_id          UUID REFERENCES products(id),
  sku                 VARCHAR(100) UNIQUE,
  barcode            VARCHAR(100),
  variant_title      VARCHAR(255),

  -- Options (Size, Color, Material, etc.)
  option1_name        VARCHAR(50),  -- e.g., 'Size'
  option1_value       VARCHAR(100), -- e.g., 'Medium'
  option2_name        VARCHAR(50),  -- e.g., 'Color'
  option2_value       VARCHAR(100), -- e.g., 'Blue'
  option3_name        VARCHAR(50),  -- e.g., 'Material'
  option3_value       VARCHAR(100), -- e.g., 'Cotton'

  -- Pricing
  price               DECIMAL(10,2) NOT NULL CHECK (price >= 0.01), -- Minimum 1 cent
  compare_at_price    DECIMAL(10,2) CHECK (compare_at_price >= 0.01 OR compare_at_price IS NULL),
  cost_per_item       DECIMAL(10,2) CHECK (cost_per_item >= 0.00), -- Cost can be 0 for digital/free samples
  profit_margin       DECIMAL(5,2),

  -- Inventory  ?? THIS IS GOING TO BE VERY HARD TO GRASP IF IT WON'T BE SEPERATED.
  inventory_quantity  INTEGER DEFAULT 0,
  inventory_policy    ENUM('deny', 'continue') DEFAULT 'deny',
  inventory_tracked   BOOLEAN DEFAULT true,
  low_stock_threshold INTEGER DEFAULT 10,

  -- Physical Properties
  weight              DECIMAL(8,2),
  length              DECIMAL(8,2),
  width               DECIMAL(8,2),
  height              DECIMAL(8,2),
  volume              DECIMAL(10,3),

  -- Tax & Fulfillment
  taxable             BOOLEAN DEFAULT true,
  tax_code            VARCHAR(50),
  fulfillment_service VARCHAR(100) DEFAULT 'manual',
  requires_shipping   BOOLEAN DEFAULT true,

  -- Availability
  available           BOOLEAN DEFAULT true,
  available_date      TIMESTAMP, -- THIS PRODUCT WILL BE AVAILABLE IN 20TH JUNE
  discontinue_date    TIMESTAMP,

  -- Multi-location Inventory
  inventory_locations JSONB, -- {location_id: quantity}

  -- Advanced Variant Features
  is_default          BOOLEAN DEFAULT false,
  sort_order          INTEGER DEFAULT 0,
  variant_image_id    UUID,

  -- Timestamps & Audit Trail
  created_at          TIMESTAMP DEFAULT NOW(),
  created_by          UUID, -- User who created the variant
  updated_at          TIMESTAMP DEFAULT NOW(),
  updated_by          UUID, -- User who last updated the variant
  deleted_at          TIMESTAMP NULL,
  deleted_by          UUID  -- User who soft-deleted the variant
);

-- Product Media Table
product_media (
  id                  UUID PRIMARY KEY,
  product_id          UUID REFERENCES products(id),
  variant_id          UUID REFERENCES product_variants(id) NULL,

  -- Media Details
  media_type          ENUM('image', 'video', '3d_model', 'audio') DEFAULT 'image',
  source_url          TEXT NOT NULL,
  alt_text            VARCHAR(255),
  title               VARCHAR(255),

  -- Image Specific
  width               INTEGER,
  height              INTEGER,
  file_size           INTEGER, -- bytes
  format              VARCHAR(10), -- 'jpg', 'png', 'webp'

  -- Video Specific
  duration            INTEGER, -- seconds
  thumbnail_url       TEXT,

  -- Organization
  position            INTEGER DEFAULT 0,
  is_featured         BOOLEAN DEFAULT false,

  -- SEO
  caption             TEXT,
  metadata            JSONB,

  -- Timestamps & Audit Trail
  created_at          TIMESTAMP DEFAULT NOW(),
  created_by          UUID, -- User who uploaded the media
  updated_at          TIMESTAMP DEFAULT NOW(),
  updated_by          UUID, -- User who last updated the media
  deleted_at          TIMESTAMP NULL,
  deleted_by          UUID  -- User who soft-deleted the media
);

-- Product Collections Junction Table
product_collections (
  id                  UUID PRIMARY KEY,
  product_id          UUID REFERENCES products(id),
  collection_id       UUID REFERENCES collections(id),
  position            INTEGER DEFAULT 0,
  featured_in_collection BOOLEAN DEFAULT false,
  
  -- Timestamps & Audit Trail
  created_at          TIMESTAMP DEFAULT NOW(),
  created_by          UUID, -- User who added product to collection
  updated_at          TIMESTAMP DEFAULT NOW(),
  updated_by          UUID, -- User who last updated the relationship
  deleted_at          TIMESTAMP NULL,
  deleted_by          UUID  -- User who removed product from collection
);

-- Product Reviews Table
product_reviews (
  id                  UUID PRIMARY KEY,
  product_id          UUID REFERENCES products(id),
  variant_id          UUID REFERENCES product_variants(id) NULL,
  user_id             UUID REFERENCES users(id),

  -- Review Content
  rating              INTEGER CHECK (rating >= 1 AND rating <= 5),
  title               VARCHAR(255),
  content             TEXT,

  -- Media
  review_images       TEXT[],
  review_videos       TEXT[],

  -- Verification
  verified_purchase   BOOLEAN DEFAULT false,

  -- Moderation
  status              ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  moderation_notes    TEXT,

  -- Helpfulness
  helpful_count       INTEGER DEFAULT 0,
  unhelpful_count     INTEGER DEFAULT 0,

  -- Timestamps & Audit Trail
  created_at          TIMESTAMP DEFAULT NOW(),
  created_by          UUID, -- User who created the review (same as user_id)
  updated_at          TIMESTAMP DEFAULT NOW(),
  updated_by          UUID, -- User who last moderated/updated the review
  deleted_at          TIMESTAMP NULL,
  deleted_by          UUID  -- User who soft-deleted the review
);

-- Product Custom Attributes Table
product_attributes (
  id                  UUID PRIMARY KEY,
  product_id          UUID REFERENCES products(id),
  variant_id          UUID REFERENCES product_variants(id) NULL,

  -- Custom Attribute Structure
  namespace           VARCHAR(100) NOT NULL, -- e.g., 'custom', 'seo', 'google_shopping'
  attribute_key       VARCHAR(100) NOT NULL, -- e.g., 'fabric_care', 'google_product_category'
  value               TEXT,
  value_type          ENUM('string', 'integer', 'decimal', 'boolean', 'date', 'json', 'url') DEFAULT 'string',

  -- Organization
  description         VARCHAR(255),
  is_public           BOOLEAN DEFAULT false,

  -- Timestamps & Audit Trail
  created_at          TIMESTAMP DEFAULT NOW(),
  created_by          UUID, -- User who created the custom attribute
  updated_at          TIMESTAMP DEFAULT NOW(),
  updated_by          UUID, -- User who last updated the custom attribute
  deleted_at          TIMESTAMP NULL,
  deleted_by          UUID, -- User who soft-deleted the custom attribute

  UNIQUE(product_id, variant_id, namespace, attribute_key)
);

-- Product Relations Table (Cross-sells, Up-sells, etc.)
product_relations (
  id                  UUID PRIMARY KEY,
  product_id          UUID REFERENCES products(id),
  related_product_id  UUID REFERENCES products(id),
  relation_type       ENUM('cross_sell', 'up_sell', 'bundle', 'alternative', 'accessory', 'replacement_part'),
  strength            DECIMAL(3,2) DEFAULT 1.00, -- Relationship strength 0.00-1.00
  is_bidirectional    BOOLEAN DEFAULT false,
  
  -- Timestamps & Audit Trail
  created_at          TIMESTAMP DEFAULT NOW(),
  created_by          UUID, -- User who created the relationship
  updated_at          TIMESTAMP DEFAULT NOW(),
  updated_by          UUID, -- User who last updated the relationship
  deleted_at          TIMESTAMP NULL,
  deleted_by          UUID  -- User who soft-deleted the relationship
);

-- Product Bundles Table
product_bundles (
  id                  UUID PRIMARY KEY,
  bundle_product_id   UUID REFERENCES products(id),
  component_product_id UUID REFERENCES products(id),
  component_variant_id UUID REFERENCES product_variants(id) NULL,
  quantity            INTEGER DEFAULT 1,
  discount_percentage DECIMAL(5,2) DEFAULT 0.00,
  is_required         BOOLEAN DEFAULT true,
  sort_order          INTEGER DEFAULT 0,
  
  -- Timestamps & Audit Trail
  created_at          TIMESTAMP DEFAULT NOW(),
  created_by          UUID, -- User who created the bundle relationship
  updated_at          TIMESTAMP DEFAULT NOW(),
  updated_by          UUID, -- User who last updated the bundle
  deleted_at          TIMESTAMP NULL,
  deleted_by          UUID  -- User who soft-deleted the bundle
);

-- Inventory History Table
inventory_history (
  id                  UUID PRIMARY KEY,
  variant_id          UUID REFERENCES product_variants(id),
  location_id         UUID,

  -- Change Details
  change_type         ENUM('adjustment', 'sale', 'return', 'transfer', 'damaged', 'found', 'restock'),
  quantity_change     INTEGER NOT NULL, -- Can be negative
  quantity_before     INTEGER NOT NULL,
  quantity_after      INTEGER NOT NULL,

  -- Context
  reason              TEXT,
  reference_id        UUID, -- Order ID, Transfer ID, etc.
  reference_type      VARCHAR(50),

  -- User & Timestamps
  user_id             UUID,
  created_at          TIMESTAMP DEFAULT NOW()
);
```

## 🔄 Import/Export Field Mapping

### CSV Import/Export Headers

```csv
# Core Product Fields
ID,Slug,Title,Body HTML,Vendor,Type,Tags,Status,Published,Template Suffix,Gift Card,
SEO Title,SEO Description,Search Keywords,Category,Brand,Supplier,
Base Price,Cost Price,Profit Margin,Weight Unit,Dimension Unit,
Age Group,Gender,Material Composition,Care Instructions,Safety Warnings,Certifications,
Carbon Footprint,Recyclable,Biodegradable,Packaging Type,
Is Customizable,Customization Options,Is Subscription Eligible,Subscription Intervals,

# Variant Fields
Variant ID,Variant Command,Variant SKU,Variant Barcode,Variant Title,
Option1 Name,Option1 Value,Option2 Name,Option2 Value,Option3 Name,Option3 Value,
Variant Price,Variant Compare At Price,Variant Cost,Variant Profit Margin,
Variant Inventory Quantity,Variant Inventory Policy,Variant Inventory Tracked,
Variant Weight,Variant Length,Variant Width,Variant Height,Variant Volume,
Variant Taxable,Variant Tax Code,Variant Fulfillment Service,Variant Requires Shipping,
Variant Available,Variant Available Date,Variant Discontinue Date,
Variant Is Default,Variant Sort Order,

# Media Fields
Image Type,Image Source,Image Command,Image Position,Image Alt Text,Image Title,
Image Width,Image Height,Image File Size,Image Format,
Video Duration,Video Thumbnail,
Media Caption,Media Metadata,

# Collection Fields
Collections,Collection Positions,Featured In Collections,

# Review Fields (Summary)
Average Rating,Review Count,Review Summary,

# Custom Attributes (Dynamic)
Attribute: namespace.attribute_key,Custom Field 1,Custom Field 2,[...],

# Relations
Cross Sell Products,Up Sell Products,Bundle Components,Alternative Products,
Accessories,Replacement Parts,

# Inventory Locations
Location: [Location Name] Quantity,[...],

# Advanced Features
Multi-Currency Prices,Regional Availability,Seasonal Availability,
Pre-Order Available,Back Order Policy,Dropship Eligible
```

## 👥 Organizational Permission System & Audit Trail

### User Tracking Fields

All major tables include comprehensive audit trail fields to support organization-level permissions:

```sql
-- Standard audit fields added to all tables
created_at     TIMESTAMP DEFAULT NOW()  -- When record was created
created_by     UUID                     -- User who created the record
updated_at     TIMESTAMP DEFAULT NOW()  -- When record was last modified
updated_by     UUID                     -- User who last modified the record
deleted_at     TIMESTAMP NULL           -- Soft delete timestamp
deleted_by     UUID                     -- User who soft-deleted the record
```

### Audit Trail Benefits

**Accountability:**
- Track who created, modified, or deleted any product data
- Full history of changes with user attribution
- Support for compliance and data governance

**Organization Permissions:**
- Role-based access control integration
- Department-level data ownership tracking
- User activity monitoring and reporting

**Data Recovery:**
- Soft delete implementation preserves data integrity
- Track deletion reasons and responsible parties
- Enable data restoration with full context

### Integration with Permission Systems

```typescript
interface AuditContext {
  userId: UUID;          // Current user performing the action
  organizationId: UUID;  // User's organization
  role: string;          // User's role (admin, manager, editor, viewer)
  department: string;    // User's department
  ipAddress: string;     // Request IP for security
  userAgent: string;     // Browser/client info
  timestamp: Date;       // Action timestamp
}

// Usage in API operations
async function updateProduct(productId: UUID, data: ProductData, context: AuditContext) {
  // Update product with audit trail
  await db.products.update({
    where: { id: productId },
    data: {
      ...data,
      updated_at: context.timestamp,
      updated_by: context.userId
    }
  });
}
```

## 📊 Data Types & Validation

### Field Validation Rules

```typescript
interface ProductValidation {
  // Required Fields
  title: {
    required: true,
    maxLength: 255,
    minLength: 1
  },
  slug: {
    required: true,
    unique: true,
    pattern: /^[a-z0-9-]+$/, // lowercase, numbers, hyphens only
    maxLength: 255
  },

  // Pricing Validation
  price: {
    type: 'decimal',
    min: 0.01, // Minimum 1 cent - prevents free products unless explicitly intended
    precision: 2,
    required: true,
    warningThresholds: {
      suspiciouslyLow: 1.00,  // Flag prices under $1 for review
      suspiciouslyHigh: 10000 // Flag prices over $10k for review
    }
  },

  // Inventory Validation
  inventory_quantity: {
    type: 'integer',
    min: 0,
    required: true
  },

  // Weight/Dimensions
  weight: {
    type: 'decimal',
    min: 0,
    precision: 3,
    unit_required: true
  },

  // Options Validation
  options: {
    maxOptions: 3,
    maxValuesPerOption: 100,
    valueMaxLength: 100
  },

  // Media Validation
  images: {
    maxCount: 50,
    maxFileSize: '10MB',
    allowedFormats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
    maxDimensions: '4000x4000'
  },

  // SEO Validation
  seo_title: {
    maxLength: 70, // Google recommendation
    recommended: true
  },
  seo_description: {
    maxLength: 160, // Google recommendation
    recommended: true
  }
}
```

## 🚀 Future-Ready Features

### Advanced E-commerce Capabilities

```sql
-- Subscription Products
product_subscriptions (
  id UUID PRIMARY KEY,
  product_id UUID REFERENCES products(id),
  interval_type ENUM('day', 'week', 'month', 'year'),
  interval_count INTEGER,
  discount_percentage DECIMAL(5,2),
  min_cycles INTEGER,
  max_cycles INTEGER,
  trial_days INTEGER
);

-- Product Personalization
product_personalizations (
  id UUID PRIMARY KEY,
  product_id UUID REFERENCES products(id),
  personalization_type ENUM('text', 'image', 'color', 'material'),
  field_name VARCHAR(100),
  field_label VARCHAR(100),
  is_required BOOLEAN DEFAULT false,
  character_limit INTEGER,
  allowed_values TEXT[],
  additional_cost DECIMAL(10,2) DEFAULT 0
);

-- Product Availability Rules
product_availability_rules (
  id UUID PRIMARY KEY,
  product_id UUID REFERENCES products(id),
  rule_type ENUM('date_range', 'quantity_limit', 'user_group', 'geographic', 'seasonal'),
  rule_data JSONB,
  is_active BOOLEAN DEFAULT true
);

-- Product Recommendations Engine
product_recommendations (
  id UUID PRIMARY KEY,
  product_id UUID REFERENCES products(id),
  recommended_product_id UUID REFERENCES products(id),
  recommendation_type ENUM('ai_generated', 'manual', 'behavior_based', 'content_based'),
  score DECIMAL(5,4),
  algorithm_version VARCHAR(10),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Product Experiments (A/B Testing)
product_experiments (
  id UUID PRIMARY KEY,
  product_id UUID REFERENCES products(id),
  experiment_name VARCHAR(100),
  variant_type ENUM('price', 'title', 'description', 'images', 'layout'),
  control_value TEXT,
  test_value TEXT,
  start_date TIMESTAMP,
  end_date TIMESTAMP,
  conversion_metric ENUM('views', 'carts', 'purchases', 'revenue'),
  is_active BOOLEAN DEFAULT false
);

-- Multi-Currency Support
product_currency_prices (
  id UUID PRIMARY KEY,
  product_id UUID REFERENCES products(id),
  variant_id UUID REFERENCES product_variants(id),
  currency_code CHAR(3), -- ISO 4217
  price DECIMAL(10,2),
  compare_at_price DECIMAL(10,2),
  cost_price DECIMAL(10,2),
  auto_convert BOOLEAN DEFAULT false,
  last_updated TIMESTAMP DEFAULT NOW()
);

-- Regional/Market Specific Data
product_market_data (
  id UUID PRIMARY KEY,
  product_id UUID REFERENCES products(id),
  market_code VARCHAR(10), -- Country/Region code
  local_title VARCHAR(255),
  local_description TEXT,
  local_regulations TEXT,
  market_price DECIMAL(10,2),
  market_currency CHAR(3),
  is_available BOOLEAN DEFAULT true,
  import_duties DECIMAL(5,2),
  shipping_restrictions TEXT
);
```

### AI & ML Integration Fields

```sql
-- Product Intelligence
product_intelligence (
  id UUID PRIMARY KEY,
  product_id UUID REFERENCES products(id),

  -- Auto-generated Content
  ai_title_suggestions TEXT[],
  ai_description TEXT,
  ai_tags TEXT[],
  ai_category_suggestions TEXT[],

  -- Performance Predictions
  demand_forecast JSONB, -- {period: quantity}
  price_optimization JSONB,
  seasonality_pattern JSONB,

  -- Content Analysis
  content_score DECIMAL(3,2), -- Quality score 0-1
  seo_score DECIMAL(3,2),
  conversion_potential DECIMAL(3,2),

  -- Visual Analysis
  dominant_colors TEXT[],
  style_tags TEXT[],
  visual_similarity_hash VARCHAR(100),

  last_analyzed TIMESTAMP DEFAULT NOW()
);
```

## 📈 Performance Optimization

### Indexing Strategy

```sql
-- Performance Indexes
CREATE INDEX idx_products_status_published ON products(status, published_at);
CREATE INDEX idx_products_vendor_type ON products(vendor, product_type);
CREATE INDEX idx_products_tags_gin ON products USING gin(tags);
CREATE INDEX idx_products_search_text ON products USING gin(to_tsvector('english', title || ' ' || coalesce(body_html, '')));

CREATE INDEX idx_variants_sku ON product_variants(sku);
CREATE INDEX idx_variants_barcode ON product_variants(barcode);
CREATE INDEX idx_variants_product_available ON product_variants(product_id, available);
CREATE INDEX idx_variants_inventory ON product_variants(inventory_quantity, inventory_tracked);

CREATE INDEX idx_media_product_position ON product_media(product_id, position);
CREATE INDEX idx_media_variant_featured ON product_media(variant_id, is_featured);

CREATE INDEX idx_attributes_namespace_key ON product_attributes(namespace, attribute_key);
CREATE INDEX idx_attributes_product_public ON product_attributes(product_id, is_public);
```

## 🔄 Migration & Versioning

### Schema Versioning

```sql
-- Schema Version Tracking
CREATE TABLE schema_versions (
  id SERIAL PRIMARY KEY,
  version VARCHAR(20) NOT NULL,
  description TEXT,
  migration_file VARCHAR(255),
  applied_at TIMESTAMP DEFAULT NOW()
);

-- Version: 1.0.0 - Initial Schema
-- Version: 1.1.0 - Added Sustainability Fields
-- Version: 1.2.0 - Added AI Integration
-- Version: 1.3.0 - Added Multi-Currency Support
-- Version: 2.0.0 - Breaking: Restructured Variants
```

## 📋 Import/Export Templates

### Bulk Import Template

Available templates:

- `product_basic_import.csv` - Essential fields only
- `product_complete_import.csv` - All available fields
- `product_variants_import.csv` - Variant-focused import
- `product_media_import.csv` - Media bulk upload
- `product_inventory_import.csv` - Inventory management

### Export Configurations

```typescript
interface ExportConfig {
  includeFields: string[];
  includeVariants: boolean;
  includeMedia: boolean;
  includeCustomAttributes: boolean;
  includeInventoryHistory: boolean;
  dateRange?: {
    start: Date;
    end: Date;
  };
  filterBy?: {
    status?: string[];
    vendor?: string[];
    productType?: string[];
    tags?: string[];
  };
  format: "csv" | "xlsx" | "json" | "xml";
}
```

---

**This schema supports:**

- ✅ Complete product lifecycle management
- ✅ Complex variant structures with unlimited options
- ✅ Rich media support (images, videos, 3D models)
- ✅ Advanced inventory tracking across multiple locations
- ✅ SEO optimization and marketing features
- ✅ Sustainability and compliance tracking
- ✅ AI-powered recommendations and optimization
- ✅ Multi-currency and international market support
- ✅ Bulk import/export compatibility
- ✅ Future extensibility through custom attributes and JSON columns
