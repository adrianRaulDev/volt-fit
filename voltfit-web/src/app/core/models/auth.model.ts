export type UserRole = 'USER' | 'ADMIN';
export type AccountRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  goal?: string;
  weeklyGoal?: number;
  active: boolean;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface AccountRequest {
  id: string;
  name: string;
  email: string;
  goal: string;
  status: AccountRequestStatus;
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface AppNotification {
  id: string;
  recipientRole: UserRole;
  title: string;
  message: string;
  relatedRequestId?: string;
  read: boolean;
  createdAt: string;
}

export interface MailSettings {
  enabled: boolean;
  notificationEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  fromAddress: string;
  smtpAuth: boolean;
  starttls: boolean;
  hasPassword: boolean;
}

export interface UpdateMailSettingsPayload {
  enabled: boolean;
  notificationEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  smtpPassword?: string;
  fromAddress: string;
  smtpAuth: boolean;
  starttls: boolean;
}
