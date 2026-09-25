import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export interface UserAttrs {
  name: string;
  email: string;
  passwordHash: string;
  avatarColor: string;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserAttrs>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatarColor: { type: String, required: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const User = model<UserAttrs>('User', userSchema);
export type UserDoc = HydratedDocument<UserAttrs>;

/** Fields that are safe to populate into other documents. */
export const USER_PUBLIC_FIELDS = 'name email avatarColor';

export interface PopulatedUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  avatarColor: string;
}
