"use client";

import { AuthRequestError, requestPasswordReset } from "@prswssp/auth/client";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  buttonVariants,
} from "@prswssp/ui";
import Link from "next/link";
import { useState, type FormEvent } from "react";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setPending(true);

    try {
      const result = await requestPasswordReset(email);
      setMessage(result.message);
    } catch (caught) {
      setError(
        caught instanceof AuthRequestError
          ? caught.message
          : "Unable to request a password reset. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            P
          </span>
          <div>
            <h1 className="text-xl font-semibold">PRSWSSP Enterprise MIS</h1>
            <p className="text-sm text-muted-foreground">
              Central administration password reset
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Forgot password</CardTitle>
            <CardDescription>
              Enter the email address associated with your account. If the
              account exists, a reset link will be sent.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {message ? (
              <div className="space-y-4">
                <p
                  role="status"
                  className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
                >
                  {message}
                </p>
                <Link className={buttonVariants({ className: "w-full" })} href="/login">
                  Back to sign in
                </Link>
              </div>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@example.gov.pk"
                  />
                </div>

                {error ? (
                  <p
                    role="alert"
                    className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  >
                    {error}
                  </p>
                ) : null}

                <Button type="submit" className="w-full" disabled={pending}>
                  {pending ? "Sending..." : "Send reset link"}
                </Button>

                <p className="text-center text-sm">
                  <Link
                    className="font-medium text-primary underline-offset-4 hover:underline"
                    href="/login"
                  >
                    Back to sign in
                  </Link>
                </p>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Reset links are single use and expire after 30 minutes. Requests are
          audited.
        </p>
      </div>
    </main>
  );
}
