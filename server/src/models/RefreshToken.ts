import { Schema, model, type Types } from 'mongoose';

/**
 * Refresh tokens are opaque random strings; only their SHA-256 hash is stored.
 * Every refresh rotates the token. Tokens issued from the same login share a
 * `family`, so presenting an already-rotated token revokes the whole family
 * (refresh-token reuse detection).
 */
export interface RefreshTokenAttrs {
  user: Types.ObjectId;
  tokenHash: string;
  family: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

const refreshTokenSchema = new Schema<RefreshTokenAttrs>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// MongoDB removes expired tokens automatically.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = model<RefreshTokenAttrs>('RefreshToken', refreshTokenSchema);
