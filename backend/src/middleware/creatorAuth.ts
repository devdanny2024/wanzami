import { NextFunction, Request, Response } from "express";
import { prisma } from "../prisma.js";
import { verifyCreatorAccessToken } from "../auth/creatorJwt.js";

export interface CreatorAuthenticatedRequest extends Request {
  creator?: {
    creatorId: bigint;
    email: string;
  };
}

export const requireCreatorAuth = async (
  req: CreatorAuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Missing access token" });
    }
    const token = header.replace("Bearer ", "");
    req.creator = verifyCreatorAccessToken(token);
    const account = await prisma.creatorAccount.findUnique({ where: { id: req.creator.creatorId }, select: { status: true } });
    if (!account || account.status !== "ACTIVE") return res.status(403).json({ message: "Creator account is not active" });
    return next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};
