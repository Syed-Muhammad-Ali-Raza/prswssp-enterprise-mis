"use client";

import { AuthRequestError, resetPassword } from "@prswssp/auth/client";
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

const MIN_LENGTH = 12;

export function ResetPasswordForm({ token }: { token: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (newPassword.length < MIN_LENGTH) {
      setError(`The new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new password and confirmation do not match.");
      return;
    }

    setPending(true);
    try {
      const result = await resetPassword(token, newPassword);
      setMessage(result.message);
    } catch (caught) {
      setError(
        caught instanceof AuthRequestError
          ? caught.message
          : "Unable to reset the password. Please try again.",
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
            <CardTitle>Set a new password</CardTitle>
            <CardDescription>
              Choose a new password for your account. The reset link is single
              use and cannot be reused after a successful reset.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!token ? (
              <div className="space-y-4">
                <p
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  This reset link is missing or invalid. Request a new link to
                  continue.
                </p>
                <Link
                  className={buttonVariants({ className: "w-full" })}
                  href="/forgot-password"
                >
                  Request a new link
                </Link>
              </div>
            ) : message ? (
              <div className="space-y-4">
                <p
                  role="status"
                  className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
                >
                  {message}
                </p>
                <Link
                  className={buttonVariants({ className: "w-full" })}
                  href="/login"
                >
                  Sign in with your new password
                </Link>
              </div>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="newPassword">New password</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={MIN_LENGTH}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    At least {MIN_LENGTH} characters. Avoid common or reused
                    passwords.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm new password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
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
                  {pending ? "Resetting..." : "Reset password"}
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
      </div>
    </main>
  );
}
