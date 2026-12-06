import { reportDate, sum } from '@/lib/connected-reports';
export type CostEvent = {
    reference: string;
    date: string;
    branchId: number;
    branch: string;
    type: 'Sale' | 'Refund';
    revenueCents: number;
    revenueReliable: boolean;
    costCents: number | null;
    costMicros: string | null;
    knownCostCents: number | null;
    unknownCostUnits: number;
};
export type FinancialSnapshot = {
    costEvents: CostEvent[];
    stockValues: Record<
        string,
        { valuationCents: number | null; unknownCostUnits: number }
    >;
};
export function profitTotals(
    events: CostEvent[],
    start: string,
    end: string,
    branch: string,
) {
    const rows = events.filter((event) => {
        const date = reportDate(event.date);
        return (
            date >= start &&
            date <= end &&
            (branch === 'All branches' || event.branch === branch)
        );
    });
    const revenue = Number(
        rows.reduce((total, r) => total + BigInt(r.revenueCents), 0n),
    );
    const micros = rows.reduce(
        (total, r) => total + BigInt(r.costMicros ?? '0'),
        0n,
    );
    const absolute = micros < 0n ? -micros : micros;
    const rounded = ((absolute + 50n) / 100n) * (micros < 0n ? -1n : 1n);
    const rawCost = Number(rounded);
    const complete =
        rows.every(
            (r) =>
                r.revenueReliable &&
                r.costMicros !== null &&
                r.costCents !== null,
        ) &&
        Number.isSafeInteger(rawCost) &&
        Number.isSafeInteger(revenue) &&
        Number.isSafeInteger(revenue - rawCost);
    const cost = complete ? rawCost : null;
    return {
        rows,
        revenue,
        cost,
        profit: cost === null ? null : revenue - cost,
        margin:
            cost === null || revenue <= 0
                ? null
                : ((revenue - cost) / revenue) * 100,
        unknownUnits: sum(rows, (r) => r.unknownCostUnits),
    };
}

export function costAmount(micros: string): string {
    const amount = BigInt(micros);
    const absolute = amount < 0n ? -amount : amount;
    return (
        (amount < 0n ? '-' : '') +
        (absolute / 10000n).toString() +
        '.' +
        (absolute % 10000n).toString().padStart(4, '0')
    );
}

export function profitMetricState(
    total: ReturnType<typeof profitTotals>,
    expectedTransactions: number,
    expectedRevenue: number,
) {
    const reconciled =
        total.rows.length === expectedTransactions &&
        total.revenue === expectedRevenue;
    const costAvailable = reconciled && total.cost !== null;
    const noActivity =
        reconciled && expectedTransactions === 0 && total.rows.length === 0;
    let costDetail = 'Original batch costs less sellable returns';
    if (!reconciled)
        costDetail =
            'Report records do not match. Refresh before reviewing totals.';
    else if (total.unknownUnits > 0)
        costDetail = `Original acquisition costs are missing for ${total.unknownUnits} sold or returned units.`;
    else if (total.rows.some((row) => !row.revenueReliable))
        costDetail = 'Historical tax amounts need reconciliation.';
    else if (total.cost === null)
        costDetail =
            'Cost totals are incomplete or outside the supported reporting range.';
    else if (noActivity)
        costDetail = 'No completed sales or refunds in this period.';
    const marginValue =
        costAvailable && total.margin !== null
            ? total.margin.toFixed(2) + '%'
            : '—';
    const marginDetail = noActivity
        ? 'No completed sales or refunds in this period.'
        : !costAvailable
          ? costDetail
          : total.revenue === 0
            ? 'Net sales are zero after refunds.'
            : total.revenue < 0
              ? 'Refunds exceed sales in this period.'
              : 'Gross profit as a share of positive net sales';
    return {
        costAvailable,
        costDetail,
        marginValue,
        marginDetail,
        profitDetail: costAvailable
            ? 'Net sales less historical COGS; excludes expenses'
            : costDetail,
    };
}
