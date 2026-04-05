/**
 * CircleBridge wraps Circle's REST APIs for USDC minting,
 * Stellar transfers, USDC redemption, and fiat payouts.
 *
 * All mutating calls include an idempotency key header derived
 * from PaymentRecord ID + stage name to prevent duplicate operations.
 */
export declare class CircleBridge {
    private baseUrl;
    private apiKey;
    constructor(baseUrl: string, apiKey: string);
    private headers;
    private request;
    mintUSDC(params: {
        amount: number;
        sourceCurrency: 'usd';
        idempotencyKey: string;
    }): Promise<{
        mintId: string;
        usdcAmount: string;
        status: string;
    }>;
    getMintStatus(mintId: string): Promise<{
        status: string;
        usdcAmount: string;
    }>;
    transferUSDC(params: {
        fromWalletId: string;
        toWalletId: string;
        amount: string;
        stellarMemo?: string;
        idempotencyKey: string;
    }): Promise<{
        transferId: string;
        stellarTxHash: string;
        status: string;
    }>;
    redeemUSDC(params: {
        amount: string;
        destinationCurrency: 'usd';
        idempotencyKey: string;
    }): Promise<{
        redemptionId: string;
        status: string;
    }>;
    payoutFiat(params: {
        amount: number;
        bankAccountId: string;
        idempotencyKey: string;
    }): Promise<{
        payoutId: string;
        status: string;
        estimatedArrival: Date;
    }>;
}
