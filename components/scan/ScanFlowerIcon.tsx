import { Flower2, Scan } from "lucide-react";

// Icoon van de bloemenscanner: een tulp in een scankader (twee lucide-iconen op elkaar).
export function ScanFlowerIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <span aria-hidden className={`relative inline-flex flex-shrink-0 ${className}`} style={{ width: size, height: size }}>
      <Scan size={size} />
      <Flower2
        size={Math.round(size * 0.55)}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      />
    </span>
  );
}
