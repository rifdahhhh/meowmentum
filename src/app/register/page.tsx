import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create your Meowmentum account and start tracking your job search.",
};

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
