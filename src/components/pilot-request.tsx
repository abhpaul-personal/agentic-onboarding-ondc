"use client";

import { useId, useState } from "react";
import { Button, Card } from "@/components/ui";

const CATALOG_SOURCES = ["Excel/CSV", "WhatsApp", "Photos", "Other"] as const;

interface PilotFormState {
  name: string;
  company: string;
  sellersPerMonth: string;
  sources: Set<string>;
  message: string;
}

const EMPTY_FORM: PilotFormState = {
  name: "",
  company: "",
  sellersPerMonth: "",
  sources: new Set(),
  message: "",
};

function buildSubjectAndBody(form: PilotFormState): { subject: string; body: string } {
  const subject = `Pilot request from ${form.company || form.name || "a visitor"}`;
  const body = [
    `Name: ${form.name}`,
    `Seller app or company: ${form.company}`,
    `Sellers onboarded per month: ${form.sellersPerMonth || "(not specified)"}`,
    `Catalog sources: ${form.sources.size ? [...form.sources].join(", ") : "(none selected)"}`,
    "",
    "Message:",
    form.message || "(none)",
  ].join("\n");
  return { subject, body };
}

function buildMailto(email: string, form: PilotFormState): string {
  const { subject, body } = buildSubjectAndBody(form);
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Gmail's web compose reads its query string the standard
 * application/x-www-form-urlencoded way, where a literal "+" means a space —
 * so a raw "+" in the address (as encodeURIComponent would leave it) would
 * silently turn "abhpaul+pilots@gmail.com" into "abhpaul pilots@gmail.com".
 * URLSearchParams percent-encodes it to "%2B" instead, which decodes back to
 * the real "+": that round-trip is what "preserves" it, not leaving it bare.
 */
function buildGmailComposeUrl(email: string, form: PilotFormState): string {
  const { subject, body } = buildSubjectAndBody(form);
  const params = new URLSearchParams({ view: "cm", fs: "1", to: email, su: subject, body });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

/** Plain text for the "Copy details" fallback — the same address, subject and body, not URI-encoded. */
function buildPlainTextDetails(email: string, form: PilotFormState): string {
  const { subject, body } = buildSubjectAndBody(form);
  return `To: ${email}\nSubject: ${subject}\n\n${body}`;
}

/**
 * No backend: the form only ever hands what the visitor typed to Gmail's
 * web compose, their own mail client, or their own clipboard. Nothing here
 * is stored or sent to a third-party form service.
 */
export function PilotRequestButton({ contactEmail }: { contactEmail: string | null }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<PilotFormState>(EMPTY_FORM);
  // Set once the form is submitted, holding a snapshot of what was entered —
  // the confirmation step's three send options read from this, not `form`,
  // so clearing the form for next time can't change what they send.
  const [submittedForm, setSubmittedForm] = useState<PilotFormState | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const titleId = useId();

  const toggleSource = (source: string) => {
    setForm((f) => {
      const sources = new Set(f.sources);
      if (sources.has(source)) sources.delete(source);
      else sources.add(source);
      return { ...f, sources };
    });
  };

  const close = () => {
    setOpen(false);
    setForm(EMPTY_FORM);
    setSubmittedForm(null);
    setCopyStatus("");
  };

  if (!contactEmail) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedForm(form);
  };

  const copyDetails = async () => {
    if (!submittedForm) return;
    try {
      await navigator.clipboard.writeText(buildPlainTextDetails(contactEmail, submittedForm));
      setCopyStatus("Copied.");
    } catch {
      setCopyStatus("Couldn't copy automatically — select and copy the text below.");
    }
  };

  return (
    <>
      <Button variant="primary" type="button" onClick={() => setOpen(true)}>
        Request a pilot
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={close}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
            <Card className="max-h-[85vh] overflow-auto">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 id={titleId} className="text-base font-semibold">
                  Request a pilot
                </h2>
                <Button small variant="ghost" type="button" onClick={close} aria-label="Close">
                  ✕
                </Button>
              </div>
              {submittedForm ? (
                <div aria-labelledby={titleId} className="space-y-3">
                  <p className="text-sm">
                    Send to <b className="font-mono">{contactEmail}</b> — pick whichever works on this device.
                  </p>
                  <div className="flex flex-col gap-2">
                    <a
                      href={buildGmailComposeUrl(contactEmail, submittedForm)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block rounded-lg border border-[var(--accent)] bg-[var(--accent)] px-3.5 py-2 text-center font-semibold text-white no-underline"
                    >
                      Send with Gmail
                    </a>
                    <a
                      href={buildMailto(contactEmail, submittedForm)}
                      className="inline-block rounded-lg border border-[var(--line)] bg-white px-3.5 py-2 text-center font-semibold text-[var(--ink)] no-underline hover:border-[var(--ink3)]"
                    >
                      Use my email app
                    </a>
                    <Button type="button" onClick={copyDetails}>
                      Copy details
                    </Button>
                  </div>
                  <p aria-live="polite" className="min-h-[1em] text-xs text-[var(--real)]">
                    {copyStatus}
                  </p>
                  <pre className="whitespace-pre-wrap rounded-lg border border-[var(--line)] bg-[#fbfaf7] p-2 text-[11px] text-[var(--ink2)]">
                    {buildPlainTextDetails(contactEmail, submittedForm)}
                  </pre>
                  <div className="flex justify-end">
                    <Button type="button" variant="primary" onClick={close}>
                      Done
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={submit} aria-labelledby={titleId} className="space-y-3">
                  <label className="block text-xs text-[var(--ink2)]">
                    Name
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      className="mt-1 block w-full rounded-lg border border-[var(--line)] p-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="block text-xs text-[var(--ink2)]">
                    Seller app or company
                    <input
                      type="text"
                      required
                      value={form.company}
                      onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                      className="mt-1 block w-full rounded-lg border border-[var(--line)] p-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="block text-xs text-[var(--ink2)]">
                    Sellers onboarded per month
                    <input
                      type="text"
                      value={form.sellersPerMonth}
                      onChange={(e) => setForm((f) => ({ ...f, sellersPerMonth: e.target.value }))}
                      placeholder="e.g. 200"
                      className="mt-1 block w-full rounded-lg border border-[var(--line)] p-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <fieldset>
                    <legend className="text-xs text-[var(--ink2)]">Catalog sources</legend>
                    <div className="mt-1 flex flex-wrap gap-3">
                      {CATALOG_SOURCES.map((source) => (
                        <label key={source} className="flex items-center gap-1.5 text-sm">
                          <input
                            type="checkbox"
                            checked={form.sources.has(source)}
                            onChange={() => toggleSource(source)}
                            className="h-4 w-4"
                          />
                          {source}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <label className="block text-xs text-[var(--ink2)]">
                    Message
                    <textarea
                      value={form.message}
                      onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                      rows={3}
                      className="mt-1 block w-full rounded-lg border border-[var(--line)] p-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <p className="text-[11px] text-[var(--ink3)]">
                    Next, you&apos;ll choose how to send this. Nothing here is stored or sent anywhere by
                    this site.
                  </p>
                  <div className="flex justify-end gap-2">
                    <Button type="button" onClick={close}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary">
                      Continue
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
