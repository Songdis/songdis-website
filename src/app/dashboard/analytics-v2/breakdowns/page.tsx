"use client";

import { useTranslations } from "next-intl";

import { useMemo, useState } from "react";
import {
  IN_GRAIN_DIMENSIONS,
  OUTSIDE_GRAIN_DIMENSIONS,
  dimensionLabel,
  isOutsideGrain,
  validateBreakdown,
  type Dimension,
} from "@/lib/api/analytics-v2";
import { useAnalyticsV2, useBreakdown, useCoverage } from "@/lib/hooks/useAnalyticsV2";
import { AnalyticsV2Shell } from "@/components/dashboard/analytics-v2/Shell";
import {
  CoverageAside,
  CoverageMatrix,
} from "@/components/dashboard/analytics-v2/CoveragePanel";
import { BreakdownBars } from "@/components/dashboard/analytics-v2/charts";
import {
  Card,
  CardHeader,
  ErrorPanel,
  EmptyState,
  RowsSkeleton,
  SuppressedTag,
  SuppressionNote,
  TableView,
} from "@/components/dashboard/analytics-v2/primitives";
import { formatFull } from "@/components/dashboard/analytics-v2/theme";

const GROUPS: Array<{ label: string; dimensions: readonly string[]; note?: string }> = [
  {
    label: "exact",
    dimensions: ["platform", ...IN_GRAIN_DIMENSIONS],
    note: "exactNote",
  },
  {
    label: "grouped",
    dimensions: OUTSIDE_GRAIN_DIMENSIONS,
    note: "groupedNote",
  },
];

export default function AnalyticsV2BreakdownsPage() {
  return (
    <AnalyticsV2Shell>
      <BreakdownsContent />
    </AnalyticsV2Shell>
  );
}

function BreakdownsContent() {
  const { range, scopeToken, filters, platforms } = useAnalyticsV2();
  const t = useTranslations("dashboard.analyticsV2");
  const dl = (key: string) => (t.has(`dimensions.${key}`) ? t(`dimensions.${key}`) : dimensionLabel(key));
  const [dimension, setDimension] = useState<Dimension>("country");

  const breakdown = useBreakdown(dimension);
  const coverage = useCoverage();

  const preflight = useMemo(
    () => validateBreakdown(dimension, filters),
    [dimension, filters]
  );

  const data = breakdown.data;
  const rows = useMemo(
    () =>
      (data?.items ?? []).map((item) => ({
        key: item.key,
        label: item.label || item.key,
        value: item.value,
        share: item.share,
        suppressed: item.suppressed,
      })),
    [data]
  );

  const shown = rows.reduce((sum, r) => sum + (r.value ?? 0), 0);

  return (
    <>
      <Card index={0}>
        <div className="p-4 sm:p-5">
          <CardHeader
            title={t("bd.title")}
            subtitle={t("bd.subtitle")}
          />

          <div className="flex flex-col gap-3">
            {GROUPS.map((group) => (
              <div key={group.label} className="flex flex-col gap-1.5">
                <p className="font-body text-white/35 text-[10px] uppercase tracking-wider">
                  {t(`bd.${group.label}`)}
                  {group.note && (
                    <span className="normal-case tracking-normal text-white/25 ms-2">
                      {t(`bd.${group.note}`)}
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.dimensions.map((key) => {
                    const active = dimension === key;
                    const blocked = validateBreakdown(key as Dimension, filters) !== null;

                    return (
                      <button
                        key={key}
                        onClick={() => setDimension(key as Dimension)}
                        aria-pressed={active}
                        title={
                          blocked
                            ? t("bd.blocked")
                            : undefined
                        }
                        className={[
                          "font-body text-[11px] px-2.5 py-1 rounded-full border transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C30100]",
                          active
                            ? "text-white bg-[#C30100]/15 border-[#C30100]/45"
                            : blocked
                              ? "text-white/25 border-white/[0.05] line-through"
                              : "text-white/50 border-white/[0.08] hover:text-white hover:border-white/25",
                        ].join(" ")}
                      >
                        {dl(key)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card index={1}>
        <div className="p-4 sm:p-5">
          <CardHeader
            title={t("bd.streamsBy", { dimension: dl(dimension).toLowerCase() })}
            subtitle={`${t("rangeLabel", { from: range.from, to: range.to })}${platforms.length > 0 ? ` · ${t("bd.platformFilters", { count: platforms.length })}` : ""}`}
          />

          {preflight ? (
            <ErrorPanel
              error={t("bd.unavailable", { dimension: dl(dimension).toLowerCase() })}
              errors={preflight}
            />
          ) : breakdown.isLoading ? (
            <RowsSkeleton rows={6} />
          ) : breakdown.error ? (
            <ErrorPanel
              error={breakdown.error}
              errors={breakdown.errors}
              onRetry={breakdown.refresh}
            />
          ) : rows.length === 0 ? (
            <EmptyState message={t("bd.nothing", { dimension: dl(dimension).toLowerCase() })} />
          ) : (
            <div className={breakdown.isStale ? "av2-stale" : "av2-fresh"}>
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-4 lg:gap-5">
                <div className="min-w-0 order-2 lg:order-1">
                  <BreakdownBars
                    crossfadeKey={`${scopeToken}:${dimension}:${range.from}:${range.to}`}
                    rows={rows}
                    total={data?.total ?? 0}
                  />
                </div>

                <div className="order-1 lg:order-2">
                  <CoverageAside
                    coverage={data?.coverage}
                    dimension={dimension}
                    total={data?.total}
                    shown={shown}
                    suppressedCount={data?.suppressed?.length ?? 0}
                  />
                </div>
              </div>

              <SuppressionNote count={data?.suppressed?.length ?? 0} />

              {isOutsideGrain(dimension) && (
                <p className="font-body text-white/25 text-[10px] mt-2">
                  {t("bd.foldedNote", { dimension: dl(dimension) })}
                </p>
              )}

              <TableView
                caption={t("bd.streamsBy", { dimension: dl(dimension).toLowerCase() })}
                rows={data?.items ?? []}
                rowKey={(item) => item.key}
                columns={[
                  {
                    key: "label",
                    header: dl(dimension),
                    render: (item) => item.label || item.key,
                  },
                  {
                    key: "value",
                    header: t("cols.streams"),
                    align: "right",
                    render: (item) =>
                      item.suppressed ? <SuppressedTag /> : formatFull(item.value),
                  },
                  {
                    key: "share",
                    header: t("cols.shareShort"),
                    align: "right",
                    render: (item) =>
                      item.share === null || item.share === undefined
                        ? "—"
                        : `${(item.share * 100).toFixed(1)}%`,
                  },
                  {
                    key: "tracks",
                    header: t("cols.tracks"),
                    align: "right",
                    render: (item) => formatFull(item.tracks),
                  },
                ]}
              />
            </div>
          )}
        </div>
      </Card>

      <Card index={2}>
        <div className="p-4 sm:p-5">
          <CardHeader
            title={t("bd.platformReports")}
            subtitle={t("bd.platformReportsHint")}
          />

          {coverage.isLoading ? (
            <RowsSkeleton rows={5} />
          ) : coverage.error ? (
            <ErrorPanel
              error={coverage.error}
              errors={coverage.errors}
              onRetry={coverage.refresh}
            />
          ) : (
            <div className={coverage.isStale ? "av2-stale" : "av2-fresh"}>
              <CoverageMatrix coverage={coverage.data} />
            </div>
          )}
        </div>
      </Card>
    </>
  );
}
