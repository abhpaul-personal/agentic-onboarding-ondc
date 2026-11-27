"use client";

import { createContext, useContext, useState, type CSSProperties, type ReactNode } from "react";

// Dark enough for white text at small sizes to clear WCAG AA contrast (4.5:1).
const FICTIONAL_BRAND = { name: "Bazaarline Seller", accent: "#115e59" };

export interface BrandPreview {
  enabled: boolean;
  name: string;
}

const BrandPreviewContext = createContext<BrandPreview>({ enabled: false, name: "" });

/** Read inside a gate screen to show the fictional brand when preview mode is on. */
export function useBrandPreview(): BrandPreview {
  return useContext(BrandPreviewContext);
}

/**
 * The toggle itself is the demo's header: a visitor flips it to see what a
 * seller app's own white-labelled version of the gate screens would look
 * like. Choice lives only in this component's state — never persisted,
 * never sent anywhere — and it never touches agent, cache or scorecard
 * logic, only the name and accent colour shown on gate screens.
 */
export function BrandPreviewProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);

  return (
    <BrandPreviewContext.Provider value={enabled ? { enabled: true, name: FICTIONAL_BRAND.name } : { enabled: false, name: "" }}>
      <div style={enabled ? ({ "--accent": FICTIONAL_BRAND.accent } as CSSProperties) : undefined}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2">
          <div className="flex items-center gap-2">
            {enabled ? (
              <>
                <span className="flex h-6 w-6 items-center justify-center rounded bg-[var(--accent)] text-xs font-bold text-white">
                  B
                </span>
                <b className="text-sm tracking-tight">{FICTIONAL_BRAND.name}</b>
              </>
            ) : (
              <span className="text-sm font-semibold text-[var(--ink2)]">Demo</span>
            )}
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--ink2)]">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4"
            />
            Preview as a seller app
          </label>
        </div>
        {children}
      </div>
    </BrandPreviewContext.Provider>
  );
}
