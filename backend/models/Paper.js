
const mongoose = require('mongoose');

const sourceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      enum: ['arxiv', 'openalex'],
    },
    externalId: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const paperSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    authors: {
      type: [String],
      default: [],
    },

    abstract: {
      type: String,
      default: '',
    },

    publishedDate: {
      type: Date,
      default: null,
    },

    year: {
      type: Number,
      min: 1900,
      max: 2100,
      default: null,
    },

    primaryCategory: {
      type: String,
      default: null,
    },

    primaryFieldId: {
  type: String,
  default: null,
},

    categories: {
      type: [String],
      default: [],
    },

    sources: {
      type: [sourceSchema],
      required: true,
      validate: {
        validator: (sources) => sources.length > 0,
        message: 'A paper must have at least one source.',
      },
    },
        arxivId: {
      type: String,
      default: null,
      trim: true,
    },

    openalexId: {
      type: String,
      default: null,
      trim: true,
    },

    doi: {
      type: String,
      default: null,
      trim: true,
      lowercase: true,
    },

    url: {
      type: String,
      default: null,
    },

    pdfUrl: {
      type: String,
      default: null,
    },

    journalRef: {
      type: String,
      default: null,
    },

    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Search and filtering indexes.
paperSchema.index({ title: 'text', abstract: 'text', authors: 'text' });
paperSchema.index({ year: -1 });
paperSchema.index({ publishedDate: -1 });
paperSchema.index({ categories: 1 });

// Prevent the same source record from being stored twice.
// One document may still have multiple different sources.
// Prevent duplicate records from each source.
paperSchema.index(
  { arxivId: 1 },
  {
    unique: true,
    partialFilterExpression: { arxivId: { $type: 'string' } },
  }
);

paperSchema.index(
  { openalexId: 1 },
  {
    unique: true,
    partialFilterExpression: { openalexId: { $type: 'string' } },
  }
);

// Prevent duplicate papers with the same DOI.
paperSchema.index(
  { doi: 1 },
  {
    unique: true,
    partialFilterExpression: { doi: { $type: 'string' } },
  }
);
const Paper = mongoose.model('Paper', paperSchema, 'papers');
module.exports = Paper;
