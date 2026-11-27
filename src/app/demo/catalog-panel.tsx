"use client";

import { useState } from "react";
import * as actions from "./actions";
import { ScorecardLink } from "./scorecard-link";
import { useLiveModePassphrase } from "./live-mode-context";
import { useBrandPreview } from "./brand-preview-context";
import type { DemoState } from "@/lib/demo/state";
import { Button, Card, Chip, Confidence } from "@/components/ui";
import { targetLabel } from "@/lib/schemas/mapping-target";

/** A gate step's n is "G0".."G4" (never "FQ", a stage number, or "S1"/"S2"). */
function isGateStepNumber(n: string): boolean {
  return /^G\d$/.test(n);
}

function StepHead({ n, label, extra }: { n: string; label: string; extra?: React.ReactNode }) {
  const brand = useBrandPreview();
  const showBrand = brand.enabled && isGateStepNumber(n);
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="text-base font-semibold">
        {n} · {label}
      </h3>
      <div className="flex items-center gap-2">
        {showBrand && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11.5px] font-semibold text-white">
            {brand.name}
          </span>
        )}
        {extra}
      </div>
    </div>
  );
}

type SingleDemoState = Extract<DemoState, { kind: "single" }>;

export function CatalogPanel({
  state,
  run,
  isPending,
}: {
  state: SingleDemoState;
  run: (action: () => Promise<DemoState>) => void;
  isPending: boolean;
}) {
  const { catalog } = state;
  const liveModePassphrase = useLiveModePassphrase();
  if (!catalog) return null;

  switch (catalog.step) {
    case "intake":
      return (
        <Card>
          <StepHead n="1" label="Source intake agent" extra={<Chip kind="real">Deterministic</Chip>} />
          <p className="mb-3 text-sm text-[var(--ink2)]">Detects the format the seller uploaded and pre-fills what it can from the approved profile.</p>
          <Button variant="primary" disabled={isPending} onClick={() => run(() => actions.catalogRunIntake(state))}>
            Run source intake agent
          </Button>
        </Card>
      );

    case "extract":
      return (
        <Card>
          <StepHead n="2" label="Extraction agent" extra={<Chip kind="sim">Model, cached</Chip>} />
          <p className="mb-3 text-sm text-[var(--ink2)]">
            {catalog.rawRows ? `Parses ${catalog.rawRows.length} rows.` : "Reads the chat text or price-list photo into draft items."}
          </p>
          <Button
            variant="primary"
            disabled={isPending}
            onClick={() => run(() => actions.catalogRunExtraction(state, liveModePassphrase ?? undefined))}
          >
            Run extraction agent
          </Button>
        </Card>
      );

    case "g1":
      return (
        <Card>
          <StepHead n="G1" label="Seller confirms the extracted items" extra={<Chip kind="gate">Human gate</Chip>} />
          <div className="mb-3 overflow-auto rounded-lg border border-[var(--line)]">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#fbfaf7]">
                  {["Item", "Net qty", "Price", "Confidence"].map((h) => (
                    <th key={h} className="border-b border-[var(--line)] p-1.5 text-left font-semibold text-[var(--ink2)]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {catalog.items.map((item) => (
                  <tr key={item.id} className="border-b border-[var(--line2)]">
                    <td className="p-1.5">{item.name}</td>
                    <td className="p-1.5">{item.netQty ?? "—"}</td>
                    <td className="p-1.5">{item.price != null ? `₹${item.price}` : "—"}</td>
                    <td className="p-1.5">
                      {item.extractionConfidence != null && <Confidence value={item.extractionConfidence} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button variant="gate" disabled={isPending} onClick={() => run(() => actions.catalogConfirmG1(state))}>
            Confirm {catalog.items.length} items
          </Button>
        </Card>
      );

    case "mapping":
      return (
        <Card>
          <StepHead n="3" label="Smart mapping agent" extra={<Chip kind="sim">Model, cached per column</Chip>} />
          <p className="mb-3 text-sm text-[var(--ink2)]">
            For each column, proposes a target attribute with a confidence and a reason that quotes the
            seller&apos;s own values.
          </p>
          <Button
            variant="primary"
            disabled={isPending}
            onClick={() => run(() => actions.catalogRunMapping(state, liveModePassphrase ?? undefined))}
          >
            Run mapping agent
          </Button>
        </Card>
      );

    case "g2":
      return <G2Panel state={state} run={run} isPending={isPending} />;

    case "category":
      return (
        <Card>
          <StepHead n="4" label="Category agent" extra={<Chip kind="sim">Model, cached</Chip>} />
          <p className="mb-3 text-sm text-[var(--ink2)]">
            Classifies {catalog.items.length} items into the seller&apos;s allowed ONDC categories, using
            each item&apos;s now-resolved name.
          </p>
          <Button
            variant="primary"
            disabled={isPending}
            onClick={() => run(() => actions.catalogRunCategory(state, liveModePassphrase ?? undefined))}
          >
            Run category agent
          </Button>
        </Card>
      );

    case "validate":
      return (
        <Card>
          <StepHead n="5" label="Validation" extra={<Chip kind="real">Real checks</Chip>} />
          <p className="mb-3 text-sm text-[var(--ink2)]">
            GTIN check digit, MRP versus selling price, duplicates, unsupported claims, and required
            statutory fields — run as real code, not the model.
          </p>
          <Button variant="primary" disabled={isPending} onClick={() => run(() => actions.catalogRunValidation(state))}>
            Run validation
          </Button>
        </Card>
      );

    case "queue":
      return <QueuePanel state={state} run={run} isPending={isPending} />;

    case "g3":
      return <G3Panel state={state} run={run} isPending={isPending} />;

    case "build":
      return (
        <Card>
          <StepHead n="6" label="Catalog builder" extra={<Chip kind="real">Deterministic</Chip>} />
          <p className="mb-3 text-sm text-[var(--ink2)]">
            Builds the ONDC catalog JSON for {catalog.items.length} items and prepares the pilot phase of
            the first 10.
          </p>
          <Button variant="primary" disabled={isPending} onClick={() => run(() => actions.catalogRunBuild(state))}>
            Build catalog
          </Button>
        </Card>
      );

    case "g4":
      return (
        <Card>
          <StepHead n="G4" label="Pilot phase, then full catalog" extra={<Chip kind="gate">Human gate</Chip>} />
          <p className="mb-3 text-sm text-[var(--ink2)]">
            First the reviewer publishes a pilot phase of 10 items to the mock seller app. Then, if it is
            accepted, the seller approves the full catalog.
          </p>
          {!catalog.pilotApproved ? (
            <Button variant="gate" disabled={isPending} onClick={() => run(() => actions.catalogApproveG4Pilot(state))}>
              Reviewer: publish pilot phase (10 items)
            </Button>
          ) : (
            <Button variant="gate" disabled={isPending} onClick={() => run(() => actions.catalogApproveG4Full(state))}>
              Seller: approve the full catalog ({catalog.catalogItems?.length ?? 0} items)
            </Button>
          )}
        </Card>
      );

    case "publish":
      return (
        <Card>
          <StepHead n="7" label="Publish and monitor" extra={<Chip kind="real">Deterministic</Chip>} />
          <Button variant="primary" disabled={isPending} onClick={() => run(() => actions.catalogPublish(state))}>
            Publish full catalog
          </Button>
        </Card>
      );

    case "done":
      return (
        <Card>
          <h3 className="mb-2 text-base font-semibold">{catalog.sellerProfile.business_name} is live on the mock seller app</h3>
          <p className="text-sm text-[var(--ink2)]">
            {catalog.catalogItems?.length ?? 0} items published after {catalog.gates.length} human decisions.
          </p>
          <ScorecardLink state={state} />
        </Card>
      );

    default:
      return null;
  }
}

function G2Panel({ state, run, isPending }: { state: SingleDemoState; run: (a: () => Promise<DemoState>) => void; isPending: boolean }) {
  const { catalog } = state;
  if (!catalog) return null;
  const decisions = Object.values(catalog.columnMappings);
  return (
    <Card>
      <StepHead n="G2" label="Reviewer approves risky mappings" extra={<Chip kind="gate">Human gate</Chip>} />
      <div className="mb-3 max-h-[420px] overflow-auto rounded-lg border border-[var(--line)]">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#fbfaf7]">
              {["Column", "Proposed attribute", "Confidence", "Route"].map((h) => (
                <th key={h} className="border-b border-[var(--line)] p-1.5 text-left font-semibold text-[var(--ink2)]">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {decisions.map((d) => (
              <tr key={d.column} className="border-b border-[var(--line2)] align-top">
                <td className="p-1.5">
                  <b>{d.column}</b>
                  <div className="font-mono text-[10px] text-[var(--ink3)]">{d.candidates.map((c) => c.target ?? "—").join(" · ")}</div>
                </td>
                <td className="p-1.5">
                  <b>{targetLabel(d.proposed)}</b>
                  <div className="text-[var(--ink2)]">{d.reason}</div>
                </td>
                <td className="p-1.5">
                  <Confidence value={d.confidence} />
                </td>
                <td className="p-1.5">
                  <Chip kind={d.route === "auto" ? "ok" : d.route === "review" ? "gate" : "warn"}>{d.route}</Chip>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mb-2 text-xs text-[var(--ink2)]">
        Accepting every mapping as proposed (the demo keeps per-field overrides out of scope for M5).
      </p>
      <Button
        variant="gate"
        disabled={isPending}
        onClick={() =>
          run(() => {
            // "Accepting every mapping as proposed": approveG2 needs an explicit
            // resolution for every non-auto column, or it throws (it has no
            // reviewer input to fall back on otherwise).
            const resolutions = Object.fromEntries(
              decisions.filter((d) => d.route !== "auto").map((d) => [d.column, d.proposed]),
            );
            return actions.catalogApproveG2(state, resolutions);
          })
        }
      >
        Approve mappings
      </Button>
    </Card>
  );
}

function resolutionForType(type: string) {
  return type === "duplicate"
    ? ("dedupe" as const)
    : type === "gtin"
      ? ("clear_gtin" as const)
      : type === "claim"
        ? ("remove_claim" as const)
        : type === "net_qty_unparsed"
          ? ({ kind: "set_net_qty" as const, value: "500 g" })
          : ({ kind: "set_packed_month" as const, value: "10/2026" });
}

function QueuePanel({ state, run, isPending }: { state: SingleDemoState; run: (a: () => Promise<DemoState>) => void; isPending: boolean }) {
  const { catalog } = state;
  const [resolved, setResolved] = useState<Set<string>>(new Set());
  if (!catalog) return null;
  const queueIssues = catalog.issues.filter((i) => i.severity === "queue");
  const byType = new Map<(typeof queueIssues)[number]["type"], typeof queueIssues>();
  for (const issue of queueIssues) {
    byType.set(issue.type, [...(byType.get(issue.type) ?? []), issue]);
  }

  const resolve = (itemId: string, type: (typeof queueIssues)[number]["type"]) => {
    setResolved((s) => new Set(s).add(`${itemId}:${type}`));
    run(() => actions.catalogResolveQueueItem(state, itemId, type, resolutionForType(type)));
  };

  const resolveAllOfType = (type: (typeof queueIssues)[number]["type"]) => {
    for (const issue of byType.get(type) ?? []) {
      setResolved((s) => new Set(s).add(`${issue.itemId}:${type}`));
    }
    run(() => actions.catalogResolveQueueItemsByType(state, type, resolutionForType(type)));
  };

  return (
    <Card>
      <StepHead n="FQ" label="Fallback queue" extra={<Chip kind="warn">Needs a person</Chip>} />
      {queueIssues.length > 0 && (
        <div className="mb-3 space-y-2">
          {[...byType.entries()].map(([type, issuesOfType]) =>
            issuesOfType.length > 1 ? (
              <div key={type} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[#fbfaf7] p-2.5 text-sm">
                <span>
                  <b>{issuesOfType.length}</b> issues of type <b className="font-mono">{type}</b>
                </span>
                <Button small disabled={isPending} onClick={() => resolveAllOfType(type)}>
                  Resolve all {issuesOfType.length}
                </Button>
              </div>
            ) : null,
          )}
        </div>
      )}
      <div className="mb-3 space-y-2">
        {queueIssues.map((issue) => {
          const key = `${issue.itemId}:${issue.type}`;
          return (
            <div key={key} className="rounded-lg border border-[var(--line)] p-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span>
                  <b className="font-mono">{issue.itemId}</b> · {issue.message}
                </span>
                <Button small disabled={isPending || resolved.has(key)} onClick={() => resolve(issue.itemId, issue.type)}>
                  {resolved.has(key) ? "Resolved" : "Resolve"}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mb-2 text-xs text-[var(--ink2)]">
        {queueIssues.length === 0 ? "All items resolved." : `${queueIssues.length} item(s) still open.`}
      </p>
      <Button
        variant="gate"
        disabled={isPending || queueIssues.length > 0}
        onClick={() => run(() => actions.catalogFinishQueue(state))}
      >
        Finish fallback queue
      </Button>
      <ScorecardLink state={state} />
    </Card>
  );
}

function G3Panel({ state, run, isPending }: { state: SingleDemoState; run: (a: () => Promise<DemoState>) => void; isPending: boolean }) {
  const { catalog } = state;
  const [enteredBrands, setEnteredBrands] = useState<Set<string>>(new Set());
  const [enteredItems, setEnteredItems] = useState<Set<string>>(new Set());
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [mrpInputs, setMrpInputs] = useState<Record<string, string>>({});
  if (!catalog) return null;
  const g3Issues = catalog.issues.filter((i) => i.severity === "g3");
  const mrpIssues = g3Issues.filter((i) => i.type === "mrp");
  const packerBrands = [...new Set(catalog.items.filter((i) => !i.manufacturerOrPackerName && i.brand).map((i) => i.brand!))];
  // A source with no brand column at all (e.g. set F) still names a
  // third-party packer explicitly; without a per-item path here, an item
  // like this had no way to resolve its packer_missing/fssai issue and G3
  // sign-off would stay disabled forever.
  const packerIssueIds = new Set(
    catalog.issues.filter((i) => i.type === "packer_missing" || i.type === "fssai").map((i) => i.itemId),
  );
  const unbrandedPackerItems = catalog.items.filter((i) => packerIssueIds.has(i.id) && !i.brand);

  const enterBrand = (brand: string) => {
    setEnteredBrands((s) => new Set(s).add(brand));
    run(() =>
      actions.catalogEnterPackerForBrand(state, brand, {
        manufacturerOrPackerName: `${brand} (from label)`,
        manufacturerOrPackerAddress: "Address copied from the pack label",
        fssaiLicenceNo: "20000000000900",
      }),
    );
  };

  const enterItem = (itemId: string, packerName: string) => {
    setEnteredItems((s) => new Set(s).add(itemId));
    run(() =>
      actions.catalogEnterPackerForItem(state, itemId, {
        manufacturerOrPackerName: packerName,
        manufacturerOrPackerAddress: "Address copied from the pack label",
        fssaiLicenceNo: "20000000000900",
      }),
    );
  };

  const remaining = g3Issues.filter((i) => i.type !== "packer_missing" && i.type !== "fssai" && i.type !== "mrp");

  const correctPrice = (itemId: string, mrp: number) => {
    const raw = priceInputs[itemId];
    const value = raw != null && raw !== "" ? Number(raw) : mrp - 5;
    run(() => actions.catalogResolveMrpAtG3(state, itemId, { kind: "set_price", value }));
  };

  const correctMrp = (itemId: string, price: number) => {
    const raw = mrpInputs[itemId];
    const value = raw != null && raw !== "" ? Number(raw) : price;
    run(() => actions.catalogResolveMrpAtG3(state, itemId, { kind: "set_mrp", value }));
  };

  const removeItem = (itemId: string) => {
    run(() => actions.catalogResolveMrpAtG3(state, itemId, "drop"));
  };

  return (
    <Card>
      <StepHead n="G3" label="Seller signs off statutory fields" extra={<Chip kind="gate">Human gate</Chip>} />
      <p className="mb-3 text-sm text-[var(--ink2)]">
        Statutory values are yours to confirm. The agent only extracted them from your file, pre-filled
        them from your approved profile, or asks you below. It never fills them in itself.
      </p>

      {packerBrands.length > 0 && (
        <div className="mb-3 space-y-2">
          <h4 className="text-sm font-semibold">Branded items packed by someone else</h4>
          {packerBrands.map((brand) => (
            <div key={brand} className="flex items-center justify-between rounded-lg border border-[var(--line)] p-2.5 text-sm">
              <span>
                <b>{brand}</b> — copy packer name, address and FSSAI licence from the pack label
              </span>
              <Button small disabled={isPending || enteredBrands.has(brand)} onClick={() => enterBrand(brand)}>
                {enteredBrands.has(brand) ? "Entered" : "Enter from label"}
              </Button>
            </div>
          ))}
        </div>
      )}

      {unbrandedPackerItems.length > 0 && (
        <div className="mb-3 space-y-2">
          <h4 className="text-sm font-semibold">Third-party-packed items with no brand column</h4>
          {unbrandedPackerItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between rounded-lg border border-[var(--line)] p-2.5 text-sm">
              <span>
                <b className="font-mono">{item.id}</b> — named packer &quot;{item.manufacturerOrPackerName}&quot;; copy
                its address and FSSAI licence from the pack label
              </span>
              <Button
                small
                disabled={isPending || enteredItems.has(item.id)}
                onClick={() => enterItem(item.id, item.manufacturerOrPackerName!)}
              >
                {enteredItems.has(item.id) ? "Entered" : "Enter from label"}
              </Button>
            </div>
          ))}
        </div>
      )}

      {mrpIssues.length > 0 && (
        <div className="mb-3 space-y-2">
          <h4 className="text-sm font-semibold">Selling price above MRP</h4>
          {mrpIssues.map((issue) => {
            const item = catalog.items.find((i) => i.id === issue.itemId);
            if (!item || item.mrp == null || item.price == null) return null;
            const defaultPrice = item.mrp - 5;
            return (
              <div key={issue.itemId} className="rounded-lg border border-[var(--line)] p-2.5 text-sm">
                <p className="mb-2">
                  <b className="font-mono">{item.id}</b> — MRP {item.mrp}, selling price {item.price}
                </p>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="text-xs text-[var(--ink2)]">
                    Correct selling price
                    <input
                      type="number"
                      placeholder={String(defaultPrice)}
                      value={priceInputs[item.id] ?? ""}
                      onChange={(e) => setPriceInputs((v) => ({ ...v, [item.id]: e.target.value }))}
                      className="mt-1 block w-28 rounded-lg border border-[var(--line)] p-1.5 font-mono text-sm text-[var(--ink)]"
                    />
                  </label>
                  <Button small disabled={isPending} onClick={() => correctPrice(item.id, item.mrp!)}>
                    Use this price
                  </Button>
                  <label className="text-xs text-[var(--ink2)]">
                    Correct MRP
                    <input
                      type="number"
                      placeholder={String(item.price)}
                      value={mrpInputs[item.id] ?? ""}
                      onChange={(e) => setMrpInputs((v) => ({ ...v, [item.id]: e.target.value }))}
                      className="mt-1 block w-28 rounded-lg border border-[var(--line)] p-1.5 font-mono text-sm text-[var(--ink)]"
                    />
                  </label>
                  <Button small disabled={isPending} onClick={() => correctMrp(item.id, item.price!)}>
                    Use this MRP
                  </Button>
                  <Button small disabled={isPending} onClick={() => removeItem(item.id)}>
                    Remove item
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {remaining.length > 0 && (
        <div className="mb-3 space-y-1.5">
          <h4 className="text-sm font-semibold">Other statutory issues</h4>
          {remaining.map((issue, i) => (
            <div key={i} className="rounded-lg border border-[var(--warn)] bg-[var(--warn-soft)] p-2 text-xs text-[var(--warn)]">
              <b className="font-mono">{issue.itemId}</b> · {issue.message}
            </div>
          ))}
          <p className="text-xs text-[var(--ink3)]">
            These need a value change in the source data; resolve them there and re-run validation.
          </p>
        </div>
      )}

      <p className="mb-2 text-xs text-[var(--ink2)]">
        {g3Issues.length === 0 ? "All statutory fields resolved." : `${g3Issues.length} statutory issue(s) still open.`}
      </p>
      <Button
        variant="gate"
        disabled={isPending || g3Issues.length > 0}
        onClick={() => run(() => actions.catalogSignOffG3(state))}
      >
        Sign off statutory fields
      </Button>
      <ScorecardLink state={state} />
    </Card>
  );
}
