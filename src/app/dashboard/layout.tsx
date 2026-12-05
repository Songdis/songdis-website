import { AnalyticsV2Provider } from "@/components/dashboard/analytics-v2/AnalyticsV2Provider";

export default function DashboardSegmentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div dir="ltr">
      <AnalyticsV2Provider>{children}</AnalyticsV2Provider>
    </div>
  );
}
