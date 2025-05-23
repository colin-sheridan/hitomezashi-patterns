'use client';

import { useState, useEffect, useMemo } from 'react';

const ROWS = 33;
const COLS = 33;

type BoolMatrix = boolean[][];

/**
 * Hook to compute connected regions and 2-color them so every two regions
 * touching across a stitch have opposite colors.
 */
function useRegions(
  horizontalBorders: BoolMatrix,
  verticalBorders: BoolMatrix
): { regions: number[][]; regionColors: number[] } {
  const { regions, regionCount } = useMemo(() => {
    const regs: number[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
    let nextId = 0;
    const stack: [number, number][] = [];
    const dfs = (sy: number, sx: number) => {
      regs[sy][sx] = nextId;
      stack.push([sy, sx]);
      while (stack.length) {
        const [y, x] = stack.pop()!;
        const neighbors: [number, number, boolean | undefined][] = [
          [y - 1, x, horizontalBorders[y]?.[x]],
          [y + 1, x, horizontalBorders[y + 1]?.[x]],
          [y, x - 1, verticalBorders[y]?.[x]],
          [y, x + 1, verticalBorders[y]?.[x + 1]]
        ];
        for (const [ny, nx, hasBorder] of neighbors) {
          if (
            ny >= 0 && ny < ROWS &&
            nx >= 0 && nx < COLS &&
            hasBorder === false &&
            regs[ny][nx] === -1
          ) {
            regs[ny][nx] = nextId;
            stack.push([ny, nx]);
          }
        }
      }
      nextId++;
    };
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (regs[y][x] === -1) dfs(y, x);
      }
    }
    return { regions: regs, regionCount: nextId };
  }, [horizontalBorders, verticalBorders]);

  const regionAdj = useMemo(() => {
    const adj: Set<number>[] = Array.from({ length: regionCount }, () => new Set());
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const id = regions[y][x];
        if (y > 0 && horizontalBorders[y][x]) {
          const nid = regions[y - 1][x];
          if (nid !== id) { adj[id].add(nid); adj[nid].add(id); }
        }
        if (x > 0 && verticalBorders[y][x]) {
          const nid = regions[y][x - 1];
          if (nid !== id) { adj[id].add(nid); adj[nid].add(id); }
        }
      }
    }
    return adj;
  }, [regions, horizontalBorders, verticalBorders, regionCount]);

  const regionColors = useMemo(() => {
    const colors: (0 | 1 | null)[] = Array(regionCount).fill(null);
    for (let i = 0; i < regionCount; i++) {
      if (colors[i] !== null) continue;
      colors[i] = 0;
      const queue = [i];
      while (queue.length) {
        const u = queue.shift()!;
        for (const v of regionAdj[u]) {
          if (colors[v] === null) {
            colors[v] = (1 - (colors[u] as number)) as 0 | 1;
            queue.push(v);
          }
        }
      }
    }
    return colors as number[];
  }, [regionAdj, regionCount]);

  return { regions, regionColors };
}

export default function Grid() {
  const [horizontalBorders, setHorizontalBorders] = useState<BoolMatrix>(
    () => Array.from({ length: ROWS }, () => Array(COLS).fill(false))
  );
  const [verticalBorders, setVerticalBorders] = useState<BoolMatrix>(
    () => Array.from({ length: ROWS }, () => Array(COLS).fill(false))
  );
  const [lastUpdate, setLastUpdate] = useState<{ isRow: boolean; index: number } | null>(null);

  function regenerateRow(rowIndex: number) {
    const r = Math.random() > 0.5;
    setHorizontalBorders(hb => {
      const next = hb.map(row => [...row]);
      for (let x = 0; x < COLS; x++) next[rowIndex][x] = x % 2 === 0 ? r : !r;
      return next;
    });
    setLastUpdate({ isRow: true, index: rowIndex });
  }

  function regenerateCol(colIndex: number) {
    const c = Math.random() > 0.5;
    setVerticalBorders(vb => {
      const next = vb.map(row => [...row]);
      for (let y = 0; y < ROWS; y++) next[y][colIndex] = y % 2 === 0 ? c : !c;
      return next;
    });
    setLastUpdate({ isRow: false, index: colIndex });
  }

  useEffect(() => {
    let index = 0;
    const total = ROWS + COLS;
    const interval = setInterval(() => {
      if (index < ROWS) regenerateRow(index);
      else regenerateCol(index - ROWS);
      index = (index + 1) % total;
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const { regions, regionColors } = useRegions(horizontalBorders, verticalBorders);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${COLS}, 1fr)`,
        gridTemplateRows: `repeat(${ROWS}, 1fr)`,
        width: '100vw',
        height: '100vh',
      }}
      className="box-border"
    >
      {regions.flatMap((row, y) =>
        row.map((rid, x) => {
          const isLastRow = lastUpdate?.isRow === true && y === lastUpdate.index;
          const isLastCol = lastUpdate?.isRow === false && x === lastUpdate.index;
          const topBorder = horizontalBorders[y][x];
          const leftBorder = verticalBorders[y][x];

          // Dynamic Tailwind classes for each cell
          const classes = [
            'transition duration-500 ease-in-out',
            'box-border',
            'rounded-sm',
            topBorder && `border-t-2 ${isLastRow ? 'border-green-400' : 'border-black'}`,
            leftBorder && `border-l-2 ${isLastCol ? 'border-green-400' : 'border-black'}`,
            x === COLS - 1 && 'border-r border-black',
            y === ROWS - 1 && 'border-b border-black',
            regionColors[rid] === 0 ? 'bg-gray-200' : 'bg-violet-400'
          ]
            .filter(Boolean)
            .join(' ');

          return <div key={`${y}-${x}`} className={classes} />;
        })
      )}
    </div>
  );
}
