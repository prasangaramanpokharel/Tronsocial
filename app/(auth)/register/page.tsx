import Link from "next/link"
import { AuthHeader, RegisterForm } from "@/components/auth"

export default function RegisterPage() {
  return (
    <div className="space-y-6">
      <AuthHeader
        title="Create your account"
        subtitle="Start managing all your social media in one place"
      />
      <RegisterForm />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="text-primary font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}
