// Downloads of each release's files, oldest to newest (Evil Charts' area chart). Loaded only on project pages.
import { EvilAreaChart } from '@/components/evilcharts/charts/recharts-area-chart';
import { compact } from '@/lib/format';

const config = { downloads: { label: 'Downloads', colors: { light: ['var(--brand-text)'] } /* follows light and dark */ } };

export default function DownloadsChart({ data }: { data: { version: string; downloads: number }[] }) {
  return (
    <figure className="rounded-xl border border-hairline bg-surface-1 p-4">
      <EvilAreaChart config={config} data={data} curveType="monotone" animationType="left-to-right" className="h-56 aspect-auto">
        <EvilAreaChart.Grid />
        <EvilAreaChart.XAxis dataKey="version" tickMargin={8} />
        <EvilAreaChart.YAxis width={44} tickFormatter={(v: number) => compact(v)} />
        <EvilAreaChart.Tooltip />
        <EvilAreaChart.Area dataKey="downloads" variant="gradient" strokeVariant="solid" strokeWidth={2} />
      </EvilAreaChart>
      <figcaption className="sr-only">
        Downloads per version: {data.map(d => `${d.version}, ${d.downloads.toLocaleString('en')}`).join('; ')}.
      </figcaption>
    </figure>
  );
}
