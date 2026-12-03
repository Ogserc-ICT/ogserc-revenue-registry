import { AuthFrame } from "@/components/auth-frame";

export default function ReceiptNotFound() {
  return (
    <AuthFrame>
      <h1 className="text-lg font-semibold">Receipt not found</h1>
      <p className="mt-2 text-base text-muted">
        No OGSERC receipt matches this code. Scan it again, and if the result is the same, contact OGSERC before relying on the receipt.
      </p>
    </AuthFrame>
  );
}
