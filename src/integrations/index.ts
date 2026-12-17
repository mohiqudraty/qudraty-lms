export interface PaymentCheckoutRequest {
  enrollmentId: string;
  amountMinor: number;
  currency: string;
  idempotencyKey: string;
  successUrl: string;
  cancelUrl: string;
}

export interface PaymentProvider {
  readonly name: string;
  createCheckout(req: PaymentCheckoutRequest): Promise<{ checkoutUrl: string; providerPaymentId: string }>;
  createRefund(input: { providerPaymentId: string; amountMinor: number; idempotencyKey: string }): Promise<{ providerRefundId: string }>;
}

export interface VideoProvider {
  readonly name: string;
  createUploadUrl(input: { workspaceId: string; fileName: string }): Promise<{ uploadUrl: string; assetId: string }>;
  getSignedPlaybackUrl(input: { assetId: string; ttlSeconds: number }): Promise<{ playbackUrl: string; expiresAt: string }>;
}

export interface LiveMeetingProvider {
  readonly name: string;
  createMeeting(input: { title: string; startsAtIso: string; durationMinutes: number }): Promise<{ joinUrl: string; externalId: string }>;
}

export interface EmailProvider {
  readonly name: string;
  sendTransactional(input: { to: string; subject: string; html: string }): Promise<{ messageId: string }>;
}

export interface StorageProvider {
  readonly name: string;
  getPresignedUploadUrl(input: { key: string; contentType: string; maxBytes: number }): Promise<{ uploadUrl: string }>;
  getSignedDownloadUrl(input: { key: string; ttlSeconds: number }): Promise<{ downloadUrl: string; expiresAt: string }>;
}
