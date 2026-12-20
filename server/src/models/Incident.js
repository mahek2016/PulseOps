import mongoose from 'mongoose';

export const INCIDENT_SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

export const INCIDENT_STATUSES = [
  'Open',
  'Investigating',
  'Identified',
  'Monitoring',
  'Resolved',
];

/**
 * Allowed incident status transitions.
 * Normal progression flows Open -> Investigating -> Identified -> Monitoring -> Resolved.
 * Reopening a resolved incident is only allowed via Resolved -> Investigating.
 */
export const INCIDENT_STATUS_TRANSITIONS = Object.freeze({
  Open: Object.freeze(['Investigating']),
  Investigating: Object.freeze(['Identified']),
  Identified: Object.freeze(['Monitoring']),
  Monitoring: Object.freeze(['Resolved']),
  Resolved: Object.freeze(['Investigating']),
});

export function getAllowedNextStatuses(currentStatus) {
  return INCIDENT_STATUS_TRANSITIONS[currentStatus] || [];
}

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      maxlength: [150, 'Incident title must be at most 150 characters long'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      maxlength: [5000, 'Incident description must be at most 5000 characters long'],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Service reference is required'],
    },
    severity: {
      type: String,
      enum: {
        values: INCIDENT_SEVERITIES,
        message: `Severity must be one of: ${INCIDENT_SEVERITIES.join(', ')}`,
      },
      required: [true, 'Severity is required'],
      default: 'P3',
    },
    status: {
      type: String,
      enum: {
        values: INCIDENT_STATUSES,
        message: `Status must be one of: ${INCIDENT_STATUSES.join(', ')}`,
      },
      required: [true, 'Status is required'],
      default: 'Open',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator reference is required'],
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Resolution notes must be at most 2000 characters long'],
      default: '',
    },
    resolvedAt: {
      type: Date,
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

// Indexes for filtering, sorting, and service-deletion dependency checks
incidentSchema.index({ service: 1, createdAt: -1 });
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ severity: 1, createdAt: -1 });
incidentSchema.index({ assignedTo: 1, status: 1 });
incidentSchema.index({ createdAt: -1 });

const Incident = mongoose.model('Incident', incidentSchema);

export default Incident;
