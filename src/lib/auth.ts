import { auth } from "@clerk/nextjs/server";
import { UserRole, UserStatus } from "@prisma/client";
import { prisma } from "./prisma";

export async function requireUser() {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({
    where: {
      clerkUserId: userId,
    },
  });

  if (!user) {
    throw new Error("Application user not found");
  }

  return user;
}

export async function requireVerifiedUser() {
  const user = await requireUser();

  if (user.status !== UserStatus.VERIFIED) {
    throw new Error("User is not verified");
  }

  if (user.role === UserRole.ADMIN) {
    if (user.adminId !== null) {
      throw new Error("Invalid Admin organization configuration");
    }

    return user;
  }

  if (
    user.role !== UserRole.STUDENT &&
    user.role !== UserRole.INSTRUCTOR
  ) {
    throw new Error("Invalid user role");
  }

  if (!user.adminId) {
    throw new Error("Organization membership required");
  }

  const admin = await prisma.user.findUnique({
    where: {
      id: user.adminId,
    },
    select: {
      id: true,
      role: true,
      status: true,
      adminId: true,
    },
  });

  if (
    !admin ||
    admin.role !== UserRole.ADMIN ||
    admin.status !== UserStatus.VERIFIED ||
    admin.adminId !== null
  ) {
    throw new Error("Invalid organization membership");
  }

  return user;
}

export async function requireRole(allowedRoles: UserRole[]) {
  const user = await requireVerifiedUser();

  if (!allowedRoles.includes(user.role)) {
    throw new Error("Forbidden");
  }

  return user;
}
