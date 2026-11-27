import { DemoClient } from "./demo-client";
import { LiveModeProvider } from "./live-mode-context";
import { BrandPreviewProvider } from "./brand-preview-context";

export const metadata = {
  title: "Run the demo",
};

export default function DemoPage() {
  return (
    <BrandPreviewProvider>
      <LiveModeProvider>
        <DemoClient />
      </LiveModeProvider>
    </BrandPreviewProvider>
  );
}
