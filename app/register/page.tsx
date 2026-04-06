import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/register-form";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const count = await prisma.user.count();
  if (count > 0) {
    redirect("/login");
  }

  return <RegisterForm />;
}
