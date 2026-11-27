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

function buildMailto(email: string, form: PilotFormState): string {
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
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * No backend: the form only ever builds a mailto link from what the visitor
 * typed and hands it to their own mail client. Nothing here is stored or
 * sent to a third-party form service.
 */
export function PilotRequestButton({ contactEmail }: { contactEmail: string | null }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<PilotFormState>(EMPTY_FORM);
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
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail) return;
    window.location.href = buildMailto(contactEmail, form);
    close();
  };

  return (
    <>
      <Button
        variant="primary"
        type="button"
        disabled={!contactEmail}
        title={contactEmail ? undefined : "Pilot contact email isn't configured on this deployment yet."}
        onClick={() => setOpen(true)}
      >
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
                  Submitting opens a prefilled email in your own mail client. Nothing here is stored or
                  sent anywhere by this site.
                </p>
                <div className="flex justify-end gap-2">
                  <Button type="button" onClick={close}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary">
                    Email this request
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
