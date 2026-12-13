import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const CHART_COLORS = ['#38BDF8', '#FBBF24', '#34D399', '#A78BFA', '#F472B6', '#FB923C'];

function ChartCard({ title, subtitle, isEmpty, emptyText = 'No data recorded yet.', children }) {
  return (
    <article className="glass-card chart-card">
      <div className="chart-card__header">
        <h3 className="chart-card__title">{title}</h3>
        {subtitle && <span className="chart-card__subtitle">{subtitle}</span>}
      </div>
      {isEmpty ? (
        <div className="chart-empty">{emptyText}</div>
      ) : (
        <div className="chart-card__body">{children}</div>
      )}
    </article>
  );
}

const tooltipStyle = {
  backgroundColor: 'rgba(10, 26, 54, 0.94)',
  border: '1px solid rgba(147, 197, 253, 0.35)',
  borderRadius: '12px',
  color: '#ffffff',
  fontSize: '0.84rem',
};

/**
 * Renders all 7 MongoDB-backed analytics charts using Recharts.
 */
export default function DashboardCharts({ charts }) {
  const {
    dailyVisitors = [],
    weeklyVisitors = [],
    monthlyVisitors = [],
    deviceDistribution = [],
    browserDistribution = [],
    osDistribution = [],
    citySearches = [],
  } = charts || {};

  return (
    <section id="charts" className="charts-grid" aria-label="Visitor analytics charts">
      <ChartCard
        title="Daily Visitors"
        subtitle="Consented visits by day"
        isEmpty={dailyVisitors.length === 0}
      >
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={dailyVisitors}>
            <defs>
              <linearGradient id="dailyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#84EBFF" stopOpacity={0.75} />
                <stop offset="95%" stopColor="#84EBFF" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.14)" />
            <XAxis dataKey="date" stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <YAxis allowDecimals={false} stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area
              type="monotone"
              dataKey="visitors"
              stroke="#84EBFF"
              strokeWidth={2.5}
              fill="url(#dailyAreaGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Weekly Visitors"
        subtitle="Last 12 weeks"
        isEmpty={weeklyVisitors.length === 0}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={weeklyVisitors}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.14)" />
            <XAxis dataKey="week" stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <YAxis allowDecimals={false} stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="visitors" fill="#60A5FA" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Monthly Visitors"
        subtitle="Last 12 months"
        isEmpty={monthlyVisitors.length === 0}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={monthlyVisitors}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.14)" />
            <XAxis dataKey="month" stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <YAxis allowDecimals={false} stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="visitors" fill="#34D399" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Device Distribution"
        subtitle="Mobile vs Desktop vs Tablet"
        isEmpty={deviceDistribution.length === 0}
      >
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={deviceDistribution}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={84}
              paddingAngle={3}
            >
              {deviceDistribution.map((entry, idx) => (
                <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Browser Distribution"
        subtitle="Estimated browser usage"
        isEmpty={browserDistribution.length === 0}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={browserDistribution}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.14)" />
            <XAxis dataKey="name" stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <YAxis allowDecimals={false} stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="value" fill="#FBBF24" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Operating System Distribution"
        subtitle="Estimated OS breakdown"
        isEmpty={osDistribution.length === 0}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={osDistribution}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.14)" />
            <XAxis dataKey="name" stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <YAxis allowDecimals={false} stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="value" fill="#A78BFA" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Top City Searches"
        subtitle="Most searched weather locations"
        isEmpty={citySearches.length === 0}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={citySearches} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.14)" />
            <XAxis type="number" allowDecimals={false} stroke="rgba(255,255,255,0.75)" fontSize={12} />
            <YAxis
              type="category"
              dataKey="city"
              width={120}
              stroke="rgba(255,255,255,0.75)"
              fontSize={12}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="searches" fill="#38BDF8" radius={[0, 8, 8, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </section>
  );
}
