/** Teams require approval. Player visibility continues to exclude only takedowns. */
export const PUBLIC_TEAM_WHERE = { auditStatus: 1 } as const;
export const PUBLIC_PROFILE_WHERE = { auditStatus: { not: 3 } } as const;

export const PENDING_PROFILE_WHERE = {
  OR: [{ auditStatus: 0 }, { auditStatus: 3, takedownReviewPending: true }],
};

export function profileReviewWhere(profile: {
  auditStatus: number;
  takedownReviewPending: boolean;
  updatedAt: Date;
}) {
  return {
    auditStatus: profile.auditStatus,
    takedownReviewPending: profile.takedownReviewPending,
    updatedAt: profile.updatedAt,
  };
}

export function profileReviewData(profile: { auditStatus: number }, submit: boolean) {
  return profile.auditStatus === 3
    ? { takedownReviewPending: submit }
    : { auditStatus: submit ? 0 : 2, takedownReviewPending: false, rejectReason: null };
}

/** Visibility is internal; owners see only their review progress and rejection reason. */
export function profileForUser<T extends {
  auditStatus?: number;
  takedownReviewPending?: boolean;
  rejectReason?: string | null;
}>(profile: T) {
  const { takedownReviewPending, ...safe } = profile;
  return profile.auditStatus === 3
    ? {
      ...safe,
      auditStatus: takedownReviewPending ? 0 : 2,
      rejectReason: profile.rejectReason?.trim() || '资料审核未通过，请完善资料后重新提交审核',
    }
    : safe;
}
