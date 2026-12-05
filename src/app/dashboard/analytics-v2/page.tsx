"use client";

import { Globe2, ListMusic, Music4, Radio } from "lucide-react";
import { useTranslations } from "next-intl";
import { coverageGap, hasCoverageGap, platformLabel } from "@/lib/api/analytics-v2";
import {
  granularityForRange,
  useAnalyticsV2,
  useEngagement,
  useSummary,
  useTimeseries,
} from "@/lib/hooks/useAnalyticsV2";
import { AnalyticsV2Shell } from "@/components/dashboard/analytics-v2/Shell";
import { CoverageAside, CoverageNotes } from "@/components/dashboard/analytics-v2/CoveragePanel";
import {
  PlatformMixBars,
  TimeseriesArea,
} from "@/components/dashboard/analytics-v2/charts";
import {
  Card,
  CardHeader,
  ChartSkeleton,
  EmptyState,
  ErrorPanel,
  Legend,
  StatTile,
  SuppressionNote,
  TableView,
} from "@/components/dashboard/analytics-v2/primitives";
import {
  formatCompact,
  formatFull,
  formatRate,
  orderPlatforms,
  platformColor,
} from "@/components/dashboard/analytics-v2/theme";

export default function AnalyticsV2OverviewPage() {
  return (
    <AnalyticsV2Shell>
      <OverviewContent />
    </AnalyticsV2Shell>
  );
}

function OverviewContent() {
  const t = useTranslations("dashboard.analyticsV2");
  const { range, scopeToken } = useAnalyticsV2();
  const summary = useSummary(true);
  const series = useTimeseries("streams");
  const engagement = useEngagement();

  const s = summary.data;
  const grain = granularityForRange(range);

  const platformRows = s
    ? orderPlatforms(s.by_platform.map((p) => p.platform)).map((platform) => ({
        platform,
        streams: s.by_platform.find((p) => p.platform === platform)?.streams ?? 0,
      }))
    : [];

  const platformShown = platformRows.reduce((sum, r) => sum + r.streams, 0);
  const platformGap = coverageGap(s?.coverage, "platform");

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          index={0}
          highlight
          label={t("ov.streams")}
          value={s?.streams.total}
          deltaPct={s?.streams.delta_pct}
          previous={s?.streams.previous ?? undefined}
          loading={summary.isLoading}
          stale={summary.isStale}
          icon={<Radio size={15} />}
        />
        <StatTile
          index={1}
          label={t("ov.tracksStreamed")}
          value={s?.tracks_streamed}
          loading={summary.isLoading}
          stale={summary.isStale}
          icon={<ListMusic size={15} />}
        />
        <StatTile
          index={2}
          label={t("ov.countries")}
          value={s?.countries}
          loading={summary.isLoading}
          stale={summary.isStale}
          icon={<Globe2 size={15} />}
        />
        <StatTile
          index={3}
          label={t("ov.avgPerDay")}
          value={s?.avg_streams_per_day}
          loading={summary.isLoading}
          stale={summary.isStale}
          icon={<Music4 size={15} />}
        />
      </div>

      {summary.error && (
        <ErrorPanel
          error={summary.error}
          errors={summary.errors}
          onRetry={summary.refresh}
        />
      )}

      <Card index={4}>
        <div className="p-4 sm:p-5">
          <CardHeader
            title={t("ov.overTime")}
            subtitle={`${t(`ov.${grain === "day" ? "daily" : grain === "week" ? "weekly" : "monthly"}Totals`)} · ${t("rangeLabel", { from: range.from, to: range.to })}`}
          />

          {series.isLoading ? (
            <ChartSkeleton height={240} />
          ) : series.error ? (
            <ErrorPanel error={series.error} errors={series.errors} onRetry={series.refresh} />
          ) : !series.data || series.data.points.length === 0 ? (
            <EmptyState />
          ) : (
            <div className={series.isStale ? "av2-stale" : "av2-fresh"}>
              <TimeseriesArea
                crossfadeKey={`${scopeToken}:${range.from}:${range.to}:${grain}`}
                points={series.data.points}
                metricLabel={t("ov.streams")}
              />

              <div className="mt-3">
                <CoverageNotes coverage={series.data.coverage} dimension="platform" />
              </div>

              <SuppressionNote count={series.data.suppressed?.length ?? 0} />

              <TableView
                caption={t("ov.byDate")}
                rows={series.data.points}
                rowKey={(p) => p.date}
                columns={[
                  { key: "date", header: t("cols.date"), render: (p) => p.date },
                  {
                    key: "value",
                    header: t("cols.streams"),
                    align: "right",
                    render: (p) =>
                      p.value === null ? (
                        <span className="text-white/35">{t("hidden")}</span>
                      ) : (
                        formatFull(p.value)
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

      <Card index={5}>
        <div className="p-4 sm:p-5">
          <CardHeader
            title={t("ov.whereFrom")}
            subtitle={t("ov.whereFromHint")}
          />

          {summary.isLoading ? (
            <ChartSkeleton height={220} />
          ) : platformRows.length === 0 ? (
            <EmptyState message={t("ov.noPlatform")} />
          ) : (
            <div className={summary.isStale ? "av2-stale" : "av2-fresh"}>
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-4 lg:gap-5">
                <div className="min-w-0 order-2 lg:order-1">
                  <PlatformMixBars
                    crossfadeKey={`${scopeToken}:${range.from}:${range.to}`}
                    data={platformRows}
                  />
                  <Legend
                    className="mt-3"
                    items={platformRows.map((r) => ({
                      key: r.platform,
                      label: platformLabel(r.platform),
                      color: platformColor(r.platform),
                    }))}
                  />
                </div>

                <div className="order-1 lg:order-2">
                  <CoverageAside
                    coverage={s?.coverage}
                    dimension="platform"
                    total={s?.streams.total}
                    shown={platformShown}
                    suppressedCount={s?.suppressed?.length ?? 0}
                  />
                </div>
              </div>

              <TableView
                caption={t("ov.byPlatform")}
                rows={platformRows}
                rowKey={(r) => r.platform}
                columns={[
                  {
                    key: "platform",
                    header: t("cols.platform"),
                    render: (r) => (
                      <span className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                          style={{ backgroundColor: platformColor(r.platform) }}
                          aria-hidden
                        />
                        {platformLabel(r.platform)}
                      </span>
                    ),
                  },
                  {
                    key: "streams",
                    header: t("cols.streams"),
                    align: "right",
                    render: (r) => formatFull(r.streams),
                  },
                  {
                    key: "share",
                    header: t("cols.share"),
                    align: "right",
                    render: (r) =>
                      s && s.streams.total > 0
                        ? `${((r.streams / s.streams.total) * 100).toFixed(1)}%`
                        : "—",
                  },
                ]}
              />

              {hasCoverageGap(platformGap) && s && platformShown < s.streams.total && (
                <p className="font-body text-white/30 text-[10px] mt-2">
                  {t("ov.rowsSum", { shown: formatCompact(platformShown), total: formatCompact(s.streams.total) })}
                </p>
              )}
            </div>
          )}
        </div>
      </Card>

      <Card index={6}>
        <div className="p-4 sm:p-5">
          <CardHeader
            title={t("ov.howListened")}
            subtitle={t("ov.howListenedHint")}
          />

          {engagement.isLoading ? (
            <ChartSkeleton height={120} />
          ) : engagement.error ? (
            <ErrorPanel
              error={engagement.error}
              errors={engagement.errors}
              onRetry={engagement.refresh}
            />
          ) : !engagement.data ? (
            <EmptyState />
          ) : (
            <div className={engagement.isStale ? "av2-stale" : "av2-fresh"}>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: t("eng.completion"), value: engagement.data.overall.completed_rate },
                  { label: t("eng.shuffle"), value: engagement.data.overall.shuffle_rate },
                  { label: t("eng.repeat"), value: engagement.data.overall.repeat_rate },
                  { label: t("eng.discovery"), value: engagement.data.overall.discovery_rate },
                  { label: t("eng.cached"), value: engagement.data.overall.cached_rate },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg border border-white/[0.05] bg-white/[0.015] p-3"
                  >
                    <p className="font-body text-white/45 text-[10px]">{m.label}</p>
                    <p className="font-heading text-white text-lg mt-1 leading-none">
                      {formatRate(m.value)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-white/[0.05] bg-white/[0.015] p-3">
                  <p className="font-body text-white/45 text-[10px]">
                    {t("eng.skipsSaves", { platform: platformLabel(engagement.data.aggregated_feed.platform) })}
                  </p>
                  <p className="font-body text-white text-sm mt-1">
                    {t("eng.skipsSavesValue", { skips: formatFull(engagement.data.aggregated_feed.skip_count), saves: formatFull(engagement.data.aggregated_feed.saves_count) })}
                  </p>
                  <p className="font-body text-white/30 text-[10px] mt-1.5">
                    {t("eng.aggregatedNote")}
                  </p>
                </div>

                <div className="rounded-lg border border-white/[0.05] bg-white/[0.015] p-3">
                  <p className="font-body text-white/45 text-[10px]">{t("eng.coverage")}</p>
                  <div className="mt-1.5">
                    <CoverageNotes
                      coverage={engagement.data.coverage}
                      dimension="platform"
                    />
                  </div>
                </div>
              </div>

              <p className="font-body text-white/25 text-[10px] mt-3">
                {t("eng.noListenerId")}
              </p>
            </div>
          )}
        </div>
      </Card>
    </>
  );
}
