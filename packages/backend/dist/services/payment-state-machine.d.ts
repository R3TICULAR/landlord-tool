import type { PaymentStatus } from '@crypto-landlord/shared';
export declare function validateTransition(from: PaymentStatus, to: PaymentStatus): boolean;
export declare function transitionPaymentStatus(from: PaymentStatus, to: PaymentStatus): PaymentStatus;
