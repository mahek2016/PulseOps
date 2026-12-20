import mongoose from 'mongoose';
import { INCIDENT_STATUSES } from './Incident.js';

const incidentUpdateSchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: [true, 'Incident reference is required'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    message: {
      type: String,
      required: [true, 'Update message is required'],
      trim: true,
      maxlength: [1000, 'Update message must be at most 1000 characters long'],
    },
    oldStatus: {
      type: String,
      enum: {
        values: [...INCIDENT_STATUSES, null],
        message: `Old status must be one of: ${INCIDENT_STATUSES.join(', ')}`,
      },
      default: null,
    },
    newStatus: {
      type: String,
      enum: {
        values: [...INCIDENT_STATUSES, null],
        message: `New status must be one of: ${INCIDENT_STATUSES.join(', ')}`,
      },
      default: null,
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

// Index for loading an incident's timeline in chronological order
incidentUpdateSchema.index({ incident: 1, createdAt: 1 });

const IncidentUpdate = mongoose.model('IncidentUpdate', incidentUpdateSchema);

export default IncidentUpdate;
