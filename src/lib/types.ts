export const USER_ROLES = ['Creator', 'Reviewer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const REQUEST_STATUSES = [
  'Draft',
  'Submitted',
  'Approved',
  'Rejected',
  'Cancelled',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type RequestAction = 'SUBMIT' | 'APPROVE' | 'REJECT' | 'CANCEL';

export interface User {
  id: string;
  role: UserRole;
}

export interface RequestRecord {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedDraft {
  title: string;
  description: string;
}

export type WorkflowErrorCode =
  | 'INVALID_ROLE'
  | 'INVALID_TRANSITION'
  | 'NOT_FOUND'
  | 'FORBIDDEN';

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}
