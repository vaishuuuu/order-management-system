import { LiveStatus } from "@/hooks/useOrderSocket";

const LABEL: Record<LiveStatus, string> = {
  connecting: "Connecting…",
  live: "Live updates on",
  reconnecting: "Connection lost, reconnecting…",
};

export function LiveIndicator({ status }: { status: LiveStatus }) {
  return (
    <span className={`live live-${status}`} role="status">
      <span className="dot" aria-hidden="true" />
      {LABEL[status]}
    </span>
  );
}
