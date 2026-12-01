import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { CsBox, CsEmpty, CsPageHeader, CsSlug, CsStat } from "./cs/kit";

type DashboardStats = {
  totalUsers: number;
  activeViewersNow: number;
  streamsLast24h: number;
  newUsersLast7Days: number;
  ppvPurchasesToday: number;
  totalPpvRevenueNaira: number;
  ppvRevenueLast7DaysNaira: number;
  moviesAndSeriesCount: number;
};

type DailyStreamsPoint = { date: string; streams: number };
type DailyRevenuePoint = { date: string; revenue: number };

type DashboardResponse = {
  stats: DashboardStats;
  dailyStreams: DailyStreamsPoint[];
  dailyRevenue: DailyRevenuePoint[];
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(value);

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(value);

const authHeaders = () => {
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem("accessToken")
      : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const chartAxisTick = {
  fontFamily: "var(--font-inter), Arial, sans-serif",
  fontSize: 12,
  fill: "#83918e",
};

const chartTooltipStyle = {
  backgroundColor: "#20262b",
  border: "1px solid #3b454c",
  borderRadius: 6,
  fontFamily: "var(--font-inter), Arial, sans-serif",
  fontSize: 13,
};

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [dailyStreams, setDailyStreams] = useState<DailyStreamsPoint[]>([]);
  const [dailyRevenue, setDailyRevenue] = useState<DailyRevenuePoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/admin/dashboard/summary?days=30&engagementHours=24&activeMinutes=1", {
          method: "GET",
          headers: {
            ...authHeaders(),
          },
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error(`Failed to load dashboard (${res.status})`);
        }
        const data = (await res.json()) as DashboardResponse;
        setStats(data.stats);
        setDailyStreams(data.dailyStreams ?? []);
        setDailyRevenue(data.dailyRevenue ?? []);
      } catch (err: any) {
        setError(err?.message ?? "Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const today = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });

  const cards =
    stats === null
      ? []
      : [
          { label: "Total users", value: formatNumber(stats.totalUsers) },
          { label: "New users · 7 days", value: formatNumber(stats.newUsersLast7Days) },
          { label: "Watching right now", value: formatNumber(stats.activeViewersNow) },
          { label: "Streams · last 24h", value: formatNumber(stats.streamsLast24h) },
          { label: "PPV tickets today", value: formatNumber(stats.ppvPurchasesToday) },
          { label: "PPV revenue · 7 days", value: formatCurrency(stats.ppvRevenueLast7DaysNaira) },
          { label: "PPV revenue · all time", value: formatCurrency(stats.totalPpvRevenueNaira) },
          { label: "Catalogue titles", value: formatNumber(stats.moviesAndSeriesCount) },
        ];

  return (
    <div className="space-y-8">
      <CsPageHeader
        title="Overview"
        chip={today}
        slug="Your platform, at a glance"
      />

      <section className="dashboard-hero"><img className="dashboard-hero-image" src="/brand/cinema-still.webp" alt=""/><div><h2>Your stories.<br/>One workspace.</h2><p>Keep the catalogue moving, connect with filmmakers and follow the numbers.</p><div className="dashboard-hero-actions"><a href="#movies" className="cs-button" data-variant="rust">Manage catalogue</a><a href="#mailsuite" className="cs-button" data-variant="outline">Open MailSuite</a></div></div></section>
      {error && (
        <CsEmpty
          slug="Report unavailable"
          body={`${error}. Refresh to try again.`}
        />
      )}

      {/* Stats Grid */}
      <div className="dashboard-grid">
        {loading && !stats
          ? Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-28"
                style={{ background: "var(--cs-panel)", border: "1px solid var(--cs-line)" }}
              />
            ))
          : cards.map((stat) => (
              <CsStat key={stat.label} label={stat.label} value={stat.value} />
            ))}
      </div>

      {/* Charts */}
      <div className="dashboard-charts">
        <CsBox>
          <h2 className="dashboard-section-heading">Streaming activity</h2><p className="dashboard-chart-note">Daily streams · last 30 days</p>
          <div className="mt-4">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={dailyStreams}>
                <CartesianGrid strokeDasharray="4 4" stroke="#293137" vertical={false} />
                <XAxis dataKey="date" tick={chartAxisTick} stroke="#3a4549" />
                <YAxis tick={chartAxisTick} stroke="#3a4549" allowDecimals={false} />
                <Tooltip contentStyle={chartTooltipStyle} labelStyle={{ color: "#a3aaa7" }} />
                <Line
                  type="monotone"
                  dataKey="streams"
                  stroke="#fd7e14"
                  strokeWidth={2.5}
                  dot={{ fill: "#fd7e14", r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CsBox>

        <CsBox>
          <h2 className="dashboard-section-heading">Box office</h2><p className="dashboard-chart-note">Daily PPV revenue · NGN</p>
          <div className="mt-4">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={dailyRevenue}>
                <CartesianGrid strokeDasharray="4 4" stroke="#293137" vertical={false} />
                <XAxis dataKey="date" tick={chartAxisTick} stroke="#3a4549" />
                <YAxis tick={chartAxisTick} stroke="#3a4549" allowDecimals={false} />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={{ color: "#a3aaa7" }}
                  formatter={(value: number) => formatCurrency(value as number)}
                />
                <Bar dataKey="revenue" fill="#fd7e14" stroke="#3a4549" strokeWidth={0} radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CsBox>
      </div>
    </div>
  );
}
