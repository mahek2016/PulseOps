import mongoose from 'mongoose';

export const SERVICE_STATUSES = [
  'operational',
  'degraded',
  'outage',
  'maintenance',
];

export const SERVICE_ENVIRONMENTS = [
  'production',
  'staging',
  'development',
];

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: [100, 'Service name must be at most 100 characters long'],
      unique: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters long'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: SERVICE_STATUSES,
        message: `Status must be one of: ${SERVICE_STATUSES.join(', ')}`,
      },
      default: 'operational',
    },
    owner: {
      type: String,
      trim: true,
      maxlength: [100, 'Owner must be at most 100 characters long'],
      default: '',
    },
    environment: {
      type: String,
      enum: {
        values: SERVICE_ENVIRONMENTS,
        message: `Environment must be one of: ${SERVICE_ENVIRONMENTS.join(', ')}`,
      },
      default: 'production',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator reference is required'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

const Service = mongoose.model('Service', serviceSchema);

export default Service;
