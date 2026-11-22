import { api } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { connectDB } from "@/lib/db";
import { User } from "@/models";
import { sendVerificationEmail } from "@/server/services/auth";

export const POST = api(
  async ({ user }) => {
    await connectDB();
    const u = await User.findById(user.id).select("email username emailVerified").lean();
    if (u && !u.emailVerified) await sendVerificationEmail(user.id, u.email, u.username);
    return { ok: true };
  },
  { rate: { key: "resend", ...LIMITS.email } },
);
