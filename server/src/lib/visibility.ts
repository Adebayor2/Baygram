import type { PrismaClient } from "@prisma/client";

interface VisibilityInput {
  viewerId: string | null;
  ownerId: string;
  ownerIsPrivate: boolean;
  isAcceptedFollower: boolean;
  blockedEitherWay: boolean;
}

export function decideVisibility({
  viewerId,
  ownerId,
  ownerIsPrivate,
  isAcceptedFollower,
  blockedEitherWay,
}: VisibilityInput): boolean {
  if (viewerId === ownerId) return true;
  if (!viewerId || blockedEitherWay) return false;
  return !ownerIsPrivate || isAcceptedFollower;
}

export async function canViewOwnerContent(
  viewerId: string | null,
  ownerId: string,
  client?: PrismaClient
): Promise<boolean> {
  if (!viewerId) return false;
  if (viewerId === ownerId) return true;

  const database = client ?? (await import("../config/db.js")).prisma;
  const [owner, follow, block] = await Promise.all([
    database.profile.findUnique({
      where: { id: ownerId },
      select: { isPrivate: true },
    }),
    database.follow.findUnique({
      where: {
        followerId_followingId: { followerId: viewerId, followingId: ownerId },
      },
      select: { status: true },
    }),
    database.block.findFirst({
      where: {
        OR: [
          { blockerId: viewerId, blockedId: ownerId },
          { blockerId: ownerId, blockedId: viewerId },
        ],
      },
      select: { blockerId: true },
    }),
  ]);
  if (!owner) return false;

  return decideVisibility({
    viewerId,
    ownerId,
    ownerIsPrivate: owner.isPrivate,
    isAcceptedFollower: follow?.status === "ACCEPTED",
    blockedEitherWay: block !== null,
  });
}
