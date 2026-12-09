import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildDistributionChartData, buildWbcSubtypeChartData } from '../lib/metrics';
import { SummaryMetrics } from '../types/hematology';

interface CellChartsProps {
  metrics: SummaryMetrics;
}

export const CellCharts: React.FC<CellChartsProps> = ({ metrics }) => {
  const distData = buildDistributionChartData(metrics);
  const wbcData = buildWbcSubtypeChartData(metrics);

  return (
    <div className="flex flex-col gap-4">
      {/* Cell-Type Distribution Donut Chart */}
      <div className="glass-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-100">
          Cell-Type Distribution
        </h2>
        <div className="grid h-52 grid-cols-1 items-center gap-4 sm:grid-cols-2">
          {metrics.totalCells === 0 ? (
            <div className="col-span-2 flex h-full items-center justify-center text-xs text-slate-500">
              No detections above threshold.
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distData}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                    stroke="#0b1220"
                    strokeWidth={2}
                  >
                    {distData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f1f5f9',
                    }}
                    formatter={(value, name) => [`${value ?? 0} cells`, String(name ?? '')]}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="space-y-2.5">
                {distData.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between border-b border-slate-800/70 pb-2 last:border-b-0"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-xs font-medium text-slate-200">{item.name}</span>
                    </div>
                    <span className="text-xs tabular-nums text-slate-300">
                      <strong className="font-semibold text-slate-100">{item.count}</strong>{' '}
                      <span className="text-slate-500">({item.percentage}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Compact WBC Subtypes Bar Chart */}
      <div className="glass-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">WBC Subtypes</h2>
          <span className="text-xs tabular-nums text-violet-300">
            {metrics.wbcCount} detected
          </span>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={wbcData}
              layout="vertical"
              margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={{ stroke: '#1e293b' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="subtype"
                width={84}
                tick={{ fill: '#cbd5e1', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#1e293b', opacity: 0.35 }}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#f1f5f9',
                }}
                formatter={(value) => [`${value ?? 0} cells`, 'Count']}
              />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={18}>
                {wbcData.map((entry) => (
                  <Cell key={entry.subtype} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
