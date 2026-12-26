import { notFound } from "next/navigation";

// Preserve the original template examples for local development only.
export default function LabLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV !== "development") notFound();
  return children;
}
