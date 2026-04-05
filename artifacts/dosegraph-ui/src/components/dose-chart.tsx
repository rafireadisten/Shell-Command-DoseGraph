import * as React from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell
} from "recharts";
import { format } from "date-fns";
import { type Drug, type DoseEntry } from "@workspace/api-client-react";

interface DoseChartProps {
  drug: Drug;
  doses: DoseEntry[];
}

export function DoseChart({ drug, doses }: DoseChartProps) {
  // Sort doses chronologically
  const sortedDoses = [...doses].sort((a, b) => new Date(a.takenAt).getTime() - new Date(b.takenAt).getTime());

  // Prepare data
  const chartData = sortedDoses.map((dose) => ({
    ...dose,
    formattedTime: format(new Date(dose.takenAt), "MMM d, h:mm a"),
  }));

  if (chartData.length === 0) {
    return (
      <div className="h-[350px] w-full flex items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20">
        <p className="text-muted-foreground font-medium">No dose data available to graph.</p>
      </div>
    );
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as DoseEntry & { formattedTime: string };
      return (
        <div className="bg-white/95 backdrop-blur-md p-4 rounded-xl shadow-xl border border-border">
          <p className="font-semibold text-foreground mb-1">{data.formattedTime}</p>
          <div className="space-y-1 text-sm">
            <p className="text-primary font-bold">
              Dose: {data.amountMg} {drug.unit}
            </p>
            <p className={data.percentOfMaxSingle >= 100 ? "text-destructive font-semibold" : "text-muted-foreground"}>
              Single Limit: {Math.round(data.percentOfMaxSingle)}%
            </p>
            <p className={data.percentOfMaxDaily >= 100 ? "text-destructive font-semibold" : "text-muted-foreground"}>
              Daily Limit: {Math.round(data.percentOfMaxDaily)}%
            </p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="h-[400px] w-full mt-4 animate-in fade-in duration-500">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
          <defs>
            <linearGradient id="colorGreen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="hsl(var(--success))" stopOpacity={0.8}/>
              <stop offset="95%" stopColor="hsl(var(--success))" stopOpacity={0.2}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
          
          <XAxis
            dataKey="formattedTime"
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            dy={10}
          />
          
          <YAxis
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            dx={-10}
            domain={[0, (dataMax: number) => Math.max(100, Math.ceil(dataMax / 10) * 10)]}
            tickFormatter={(value) => `${value}%`}
            label={{ 
              value: "% Max Dose", 
              angle: -90, 
              position: "insideLeft",
              fill: "hsl(var(--muted-foreground))",
              fontSize: 12,
              fontWeight: 600
            }}
          />
          
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--muted)/0.3)' }} />
          
          <ReferenceLine 
            y={75} 
            stroke="hsl(var(--warning))" 
            strokeDasharray="4 4" 
            strokeWidth={2}
            label={{ 
              position: 'insideTopRight', 
              value: 'Warning (75%)', 
              fill: 'hsl(var(--warning))', 
              fontSize: 12,
              fontWeight: 600 
            }} 
          />
          
          <ReferenceLine 
            y={100} 
            stroke="hsl(var(--destructive))" 
            strokeDasharray="4 4" 
            strokeWidth={2}
            label={{ 
              position: 'insideTopRight', 
              value: 'Max Single (100%)', 
              fill: 'hsl(var(--destructive))', 
              fontSize: 12,
              fontWeight: 600
            }} 
          />
          
          <Bar dataKey="percentOfMaxSingle" radius={[6, 6, 0, 0]} maxBarSize={48}>
            {chartData.map((entry, index) => {
              const isDanger = entry.percentOfMaxSingle >= 100 || entry.percentOfMaxDaily >= 100;
              const isWarning = entry.percentOfMaxSingle >= 75 || entry.percentOfMaxDaily >= 75;
              
              const fill = isDanger 
                ? 'hsl(var(--destructive))' 
                : isWarning 
                  ? 'hsl(var(--warning))' 
                  : 'hsl(var(--success))';
                  
              return <Cell key={`cell-${index}`} fill={fill} className="transition-all duration-300 hover:opacity-80" />;
            })}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
