import { Area, AreaChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const palette = {
  accent: "#d5dbe3",
  muted: "#9aa0a8",
  elevated: "#15171a",
  fg: "#f3f4f5",
};

function tipStyle() {
  return {
    background: palette.elevated,
    border: "none",
    borderRadius: 12,
    color: palette.fg,
    boxShadow: "0 0 0 1px #2a2d31",
  };
}

export function VolumeChart({ data, name = "Volume" }: { data: { label: string; volume: number; sessions: number }[]; name?: string }) {
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={{ fill: palette.muted, fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Tooltip
            contentStyle={tipStyle()}
            labelStyle={{ color: palette.muted }}
            formatter={(value) => [typeof value === "number" ? value.toLocaleString("en-US") : String(value ?? ""), name]}
          />
          <Area type="monotone" dataKey="volume" stroke={palette.accent} fill={palette.accent} fillOpacity={0.16} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LiftChart({ data }: { data: { label: string; e1rm: number }[] }) {
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={{ fill: palette.muted, fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis hide domain={["dataMin - 5", "dataMax + 5"]} />
          <Tooltip
            contentStyle={tipStyle()}
            labelStyle={{ color: palette.muted }}
            formatter={(value) => [typeof value === "number" ? String(value) : String(value ?? ""), "Est. 1RM"]}
          />
          <Line type="monotone" dataKey="e1rm" stroke={palette.accent} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
