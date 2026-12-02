"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { SectionHeading } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { useFormAction } from "@/components/ui/use-form-action";
import { MAX_SIGNATURE_BYTES } from "@/lib/signature-limits";
import { removeSignatureAction, uploadSignatureAction } from "./signature-actions";

interface Props {
  /** The saved signatory; the signature is stored under this name. */
  signatoryName: string;
  current: { src: string; signatoryName: string; uploadedBy: string; uploadedAt: string; prints: boolean } | null;
}

export function SignaturePanel({ signatoryName, current }: Props) {
  const [state, action, pending] = useFormAction(uploadSignatureAction);
  const [removing, startRemove] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [chosen, setChosen] = useState<"none" | "ready" | "tooBig">("none");
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      toast(state.message ?? "Signature saved");
      formRef.current?.reset();
    }
  }, [state, toast]);

  const remove = () =>
    startRemove(async () => {
      const r = await removeSignatureAction();
      setConfirming(false);
      toast(r.ok ? (r.message ?? "Signature removed") : r.error, r.ok ? undefined : "error");
    });

  return (
    <section className="mt-12 max-w-3xl">
      <SectionHeading
        title="Signature on receipts"
        description="Printed on every official receipt, with the confirmation date once Finance has confirmed it. Demand notices keep a blank line."
      />
      {current ? (
        <div className="mb-6 flex flex-wrap items-center gap-5">
          <div className="paper rounded-control border border-border bg-surface p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- inline signature, never a public URL */}
            <img src={current.src} alt={`Signature of ${current.signatoryName}`} className="h-16 w-56 object-contain" />
          </div>
          <div className="min-w-0 text-sm">
            <p className="font-medium">{current.signatoryName}</p>
            <p className="text-muted">
              Uploaded by {current.uploadedBy}, {current.uploadedAt}
            </p>
            {!current.prints && (
              <p className="mt-1 text-amber-text">
                Not printing: the signatory is now {signatoryName || "blank"}. Upload their signature.
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {confirming ? (
                <>
                  <Button type="button" variant="secondary" size="sm" disabled={removing} onClick={remove}>
                    Yes, remove it
                  </Button>
                  <Button type="button" variant="ghost" size="sm" disabled={removing} onClick={() => setConfirming(false)}>
                    Keep it
                  </Button>
                </>
              ) : (
                <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                  Remove signature
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="mb-5 text-sm text-muted">No signature yet. Receipts print a blank line to sign by hand.</p>
      )}

      <form ref={formRef} onSubmit={action} onReset={() => setChosen("none")} className="flex flex-col items-start gap-4">
        <div className="flex w-full flex-col gap-1.5">
          <label htmlFor="signature" className="text-sm font-medium">
            {current ? "Replace with a new image" : "Signature image"}
          </label>
          <input
            id="signature"
            name="signature"
            type="file"
            accept="image/png,image/jpeg"
            required
            aria-describedby="signature-hint"
            onChange={(e) => {
              const file = e.target.files?.[0];
              setChosen(!file ? "none" : file.size > MAX_SIGNATURE_BYTES ? "tooBig" : "ready");
            }}
            className="w-full max-w-md text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface-raised file:px-3 file:py-2 file:text-text"
          />
          <p id="signature-hint" className="text-sm text-muted">
            PNG or JPEG, under 500 KB, cropped close to the signature. A PNG with a transparent background looks best.
          </p>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="agreed" required className="mt-0.5 size-4 accent-[var(--emerald-600)]" />
          <span>
            This is the signature of {signatoryName || "the saved signatory"}, who has agreed to it being printed on receipts.
          </span>
        </label>
        {chosen === "tooBig" && (
          <FormMessage tone="error">That image is too large. Crop it close to the signature and save it under 500 KB.</FormMessage>
        )}
        {chosen === "ready" && !pending && (
          <p role="status" className="text-sm text-amber-text">
            Not saved yet. Tick the box, then press Upload signature.
          </p>
        )}
        {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
        <Button type="submit" variant="secondary" disabled={pending || chosen === "tooBig"}>
          {pending ? "Uploading…" : "Upload signature"}
        </Button>
      </form>
    </section>
  );
}
