// Payment status state machine
export type PaymentStatus =
  | 'initiated'
  | 'processing'
  | 'settled'
  | 'paid_out'
  | 'failed'
  | 'refunding'
  | 'refunded';

export type LeaseStatus = 'active' | 'cancelled';

export type RecurringScheduleStatus = 'active' | 'paused' | 'cancelled';

export type LateFeeStatus = 'applied' | 'waived' | 'paid';

export type LateFeeType = 'fixed' | 'percentage';

export type KYCVerificationStatus = 'pending' | 'verified' | 'failed';

export type AMLAlertStatus = 'pending_review' | 'cleared' | 'escalated';

export type UserType = 'tenant' | 'landlord';

export type UserRole = 'tenant' | 'landlord';

export type NotificationType = 'info' | 'warning' | 'success';
