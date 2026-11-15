// A campus up close, in the Campus view (clickable) or a rival's page (look only): the same drawing
// as on the map, in a frame you can zoom and pan.
import { useEffect, useRef, useState } from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomTransform } from "d3-zoom";
import { CampusScene, RING, sceneGeometry, STUB, type PlotRect, type PlotState } from "./CampusScene";
import { p } from "./campusArt";

export type { PlotState };

interface Props {
  cols: number;
  rows: number;
  plots: PlotState[];
  rects?: PlotRect[];
  selected?: number | null;
  onSelect?: (plot: number) => void;
  label?: string; // accessible name
  seed?: number;
  accent?: string;
  gpuCount?: number;
  dropPlot?: number | null;
}

export function Campus({ cols, rows, plots, rects, selected = null, onSelect, label, seed = 7, accent, gpuCount, dropPlot = null }: Props) {
  const { GW, GH } = sceneGeometry(cols, rows);
  const minX = p(-RING - 0.5, GH + RING + 0.5)[0] - 10;
  const maxX = p(GW + RING + STUB * 0.55, -RING)[0];
  const minY = p(-RING - 0.5, -RING - 0.5)[1] - 130;
  const maxY = p(GW + RING, GH + RING + 0.5)[1] + 24;

  // scroll or pinch to zoom, drag to pan, like the map
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<ZoomTransform>(zoomIdentity);
  useEffect(() => {
    const svg = select(svgRef.current!);
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 4])
      .extent([
        [minX, minY],
        [maxX, maxY],
      ])
      .translateExtent([
        [minX, minY],
        [maxX, maxY],
      ])
      .on("zoom", (e) => setView(e.transform));
    svg.call(z);
    return () => {
      svg.on(".zoom", null);
    };
  }, [minX, minY, maxX, maxY]);

  return (
    <div className="campus-zoom">
      <svg ref={svgRef} className="campus-svg land-svg" viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label={label}>
        <g transform={view.toString()}>
          <CampusScene cols={cols} rows={rows} plots={plots} rects={rects} seed={seed} selected={selected} onSelect={onSelect} labels={!!onSelect} accent={accent} gpuCount={gpuCount} dropPlot={dropPlot} />
        </g>
      </svg>
    </div>
  );
}
