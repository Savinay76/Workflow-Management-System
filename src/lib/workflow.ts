import type {
  RequestAction,
  RequestRecord,
  RequestStatus,
  User,
  WorkflowErrorCode,
} from './types';

export class WorkflowError extends Error {
  public readonly code: WorkflowErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: WorkflowErrorCode,
    message: string,
    statusCode: number,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'WorkflowError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

interface TransitionRule {
  allowedRoles: readonly User['role'][];
  fromStatuses: readonly RequestStatus[];
  toStatus: RequestStatus;
}

const TRANSITION_RULES: Record<RequestAction, TransitionRule> = {
  SUBMIT: {
    allowedRoles: ['Creator'],
    fromStatuses: ['Draft'],
    toStatus: 'Submitted',
  },
  APPROVE: {
    allowedRoles: ['Reviewer'],
    fromStatuses: ['Submitted'],
    toStatus: 'Approved',
  },
  REJECT: {
    allowedRoles: ['Reviewer'],
    fromStatuses: ['Submitted'],
    toStatus: 'Rejected',
  },
  CANCEL: {
    allowedRoles: ['Creator'],
    fromStatuses: ['Draft', 'Submitted', 'Rejected'],
    toStatus: 'Cancelled',
  },
};

export function assertCanCreateRequest(actor: User): void {
  if (actor.role !== 'Creator') {
    throw new WorkflowError(
      'INVALID_ROLE',
      'Only Creators can create draft requests.',
      403,
      { actorRole: actor.role, requiredRole: 'Creator' },
    );
  }
}

export function validateTransition(
  request: Pick<RequestRecord, 'id' | 'status' | 'createdBy'>,
  actor: User,
  action: RequestAction,
): RequestStatus {
  const rule = TRANSITION_RULES[action];

  if (!rule.allowedRoles.includes(actor.role)) {
    throw new WorkflowError(
      'INVALID_ROLE',
      `Role "${actor.role}" is not permitted to perform ${action}.`,
      403,
      { action, actorRole: actor.role, allowedRoles: rule.allowedRoles },
    );
  }

  if (action === 'CANCEL' && request.status === 'Approved') {
    throw new WorkflowError(
      'INVALID_TRANSITION',
      'Approved requests cannot be cancelled.',
      409,
      { action, currentStatus: request.status, requestId: request.id },
    );
  }

  if (!rule.fromStatuses.includes(request.status)) {
    throw new WorkflowError(
      'INVALID_TRANSITION',
      `Cannot perform ${action} when request status is "${request.status}".`,
      409,
      {
        action,
        currentStatus: request.status,
        allowedFromStatuses: rule.fromStatuses,
        requestId: request.id,
      },
    );
  }

  return rule.toStatus;
}

export function getAllowedActions(
  status: RequestStatus,
  role: User['role'],
): RequestAction[] {
  return (Object.keys(TRANSITION_RULES) as RequestAction[]).filter((action) => {
    const rule = TRANSITION_RULES[action];
    if (!rule.allowedRoles.includes(role)) return false;
    if (action === 'CANCEL' && status === 'Approved') return false;
    return rule.fromStatuses.includes(status);
  });
}
