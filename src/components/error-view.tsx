import type { ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "./ui";

export function ErrorView({ error }: ErrorComponentProps) {
  return (
    <main className="mx-auto max-w-md px-4 pt-16">
      <h1 className="text-3xl font-medium">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">Your log is still saved on this phone. Reloading usually fixes it.</p>
      <p className="mt-2 text-sm break-words text-faint">{error instanceof Error ? error.message : String(error)}</p>
      <Button className="mt-6" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </main>
  );
}
