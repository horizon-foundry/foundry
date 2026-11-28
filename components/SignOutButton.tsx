"use client";

import { reset } from "@/lib/analytics";

// Sign-out posts to /auth/signout (POST-only; prefetch must not end a
// session). Before submitting, drop the analytics identity so a shared
// browser does not keep attributing events to the signed-out user.
export function SignOutButton() {
  return (
    <form
      action="/auth/signout"
      method="post"
      onSubmit={(e) => {
        // When the library has not loaded yet, hold the submit until the
        // identity is dropped, so a fast click cannot leave it behind.
        const pending = reset();
        if (!pending) return;
        e.preventDefault();
        const form = e.currentTarget;
        void pending.finally(() => form.submit());
      }}
    >
      <button type="submit" className="rp-link">
        Sign out
      </button>
    </form>
  );
}
