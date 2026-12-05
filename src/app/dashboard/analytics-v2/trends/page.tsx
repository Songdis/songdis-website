"use client";

import { useTranslations } from "next-intl";

import { useState } from "react";
import { Clock } from "lucide-react";
import { METRIC_LABELS, METRICS, RATE_METRICS, type Metric } from "@/lib/api/analytics-v2";
import {
  granularityForRange,
  useAnalyticsV2,
  useHourly,
  useTimeseries,
} from "@/lib/hooks/useAnalyticsV2";
import { AnalyticsV2Shell } from "@/components/dashboard/analytics-v2/Shell";
import { CoverageNotes, PeriodTotalNote } from "@/components/dashboard/analytics-v2/CoveragePanel";
import { HourOfDayBars, TimeseriesArea } from "@/components/dashboard/analytics-v2/charts";
import {
  Card,
  CardHeader,
  ChartSkeleton,
  EmptyState,
  ErrorPanel,
  SegmentedControl,
  SuppressionNote,
  TableView,
} from "@/components/dashboard/analytics-v2/primitives";
import {
  formatDuration,
  formatFull,
  formatRate,
} from "@/components/dashboard/analytics-v2/theme";

export default function AnalyticsV2TrendsPage() {
  return (
    <AnalyticsV2Shell>
      <TrendsContent />
    </AnalyticsV2Shell>
  );
}

function formatterFor(metric: Metric) {
  if (RATE_METRICS.has(metric)) return formatRate;
  if (metric === "avg_duration") return formatDuration;
  return formatFull;
}


function TrendsContent() {
  const { range, scopeToken } = useAnalyticsV2();
  const t = useTranslations("dashboard.analyticsV2");
  const [metric, setMetric] = useState<Metric>("streams");
  const metricLabel = (m: Metric) => (t.has(`metrics.${m}`) ? t(`metrics.${m}`) : METRIC_LABELS[m]);
  const METRIC_OPTIONS = METRICS.map((m) => ({ value: m, label: metricLabel(m) }));

  const series = useTimeseries(metric);
  const hourly = useHourly();

  const grain = granularityForRange(range);
  const format = formatterFor(metric);

  return (
    <>
      <Card index={0}>
        <div className="p-4 sm:p-5">
          <CardHeader
            title={metricLabel(metric)}
            subtitle={`${t(`grain.${grain === "day" ? "daily" : grain === "week" ? "weekly" : "monthly"}`)} · ${t("trends.oneAxis")}`}
          />

          <div className="mb-4">
            <SegmentedControl<Metric>
              ariaLabel={t("trends.metric")}
              value={metric}
              options={METRIC_OPTIONS}
              onChange={setMetric}
            />
          </div>

          {series.isLoading ? (
            <ChartSkeleton height={260} />
          ) : series.error ? (
            <ErrorPanel error={series.error} errors={series.errors} onRetry={series.refresh} />
          ) : !series.data || series.data.points.length === 0 ? (
            <EmptyState message={t("trends.noneReported", { metric: metricLabel(metric).toLowerCase() })} />
          ) : (
            <div className={series.isStale ? "av2-stale" : "av2-fresh"}>
              <TimeseriesArea
                crossfadeKey={`${scopeToken}:${metric}:${range.from}:${range.to}`}
                points={series.data.points}
                metricLabel={metricLabel(metric)}
                valueFormat={format}
                height={260}
              />

              <div className="mt-3">
                <CoverageNotes coverage={series.data.coverage} dimension="platform" />
                <PeriodTotalNote periodTotals={series.data.period_totals} />
              </div>

              <SuppressionNote count={series.data.suppressed?.length ?? 0} />

              <TableView
                caption={t("trends.byDate", { metric: metricLabel(metric) })}
                rows={series.data.points}
                rowKey={(p) => p.date}
                columns={[
                  { key: "date", header: t("cols.date"), render: (p) => p.date },
                  {
                    key: "value",
                    header: metricLabel(metric),
                    align: "right",
                    render: (p) =>
                      p.value === null ? (
                        <span className="text-white/35">{t("hidden")}</span>
                      ) : (
                        format(p.value)
                      ),
                  },
                  {
                    key: "provisional",
                    header: t("cols.status"),
                    align: "right",
                    render: (p) => (p.provisional ? t("prim.provisional") : t("settled")),
                  },
                ]}
              />
            </div>
          )}
        </div>
      </Card>

      <Card index={1}>
        <div className="p-4 sm:p-5">
          <CardHeader
            title={t("trends.hourOfDay")}
            subtitle={t("trends.hourHint")}
            action={<Clock size={15} className="text-white/25" aria-hidden />}
          />

          {hourly.isLoading ? (
            <ChartSkeleton height={180} />
          ) : hourly.error ? (
            <ErrorPanel error={hourly.error} errors={hourly.errors} onRetry={hourly.refresh} />
          ) : !hourly.data || hourly.data.hours.length === 0 ? (
            <EmptyState message={t("trends.noTimestamps")} />
          ) : (
            <div className={hourly.isStale ? "av2-stale" : "av2-fresh"}>
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-4 lg:gap-5">
                <div className="min-w-0 order-2 lg:order-1">
                  <HourOfDayBars
                    crossfadeKey={`${scopeToken}:${range.from}:${range.to}`}
                    hours={hourly.data.hours}
                  />
                </div>

              </div>

              <TableView
                caption={t("trends.hourCaption")}
                rows={hourly.data.hours}
                rowKey={(h) => String(h.hour)}
                columns={[
                  {
                    key: "hour",
                    header: t("cols.hourUtc"),
                    render: (h) => `${String(h.hour).padStart(2, "0")}:00`,
                  },
                  {
                    key: "streams",
                    header: t("cols.streams"),
                    align: "right",
                    render: (h) => formatFull(h.streams),
                  },
                ]}
              />
            </div>
          )}
        </div>
      </Card>
    </>
  );
}
