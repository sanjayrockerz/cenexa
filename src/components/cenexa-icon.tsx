import { AppWindow, BarChart3, Layers3, MessageCircle, ReceiptText, Sparkles, SquareArrowOutUpRight } from "lucide-react";

const icons = { window: AppWindow, layers: Layers3, receipt: ReceiptText, spark: Sparkles, message: MessageCircle, chart: BarChart3 } as const;

export function CenexaIcon({ name, className }: { name: keyof typeof icons; className?: string }) {
  const Icon = icons[name];
  return <Icon aria-hidden="true" className={className} strokeWidth={1.7} />;
}

export function ExternalArrow({ className }: { className?: string }) {
  return <SquareArrowOutUpRight aria-hidden="true" className={className} strokeWidth={1.8} />;
}
