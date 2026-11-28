import { useMemo } from 'react';
import { plantSvg } from '../lib/plantArt';
import { stageOf } from '../lib/plant';
import type { Color } from '../lib/types';

/** A habit's plant at its current number of votes */
export function HabitPlant({ votes, color, size }: { votes: number; color: Color; size: number }) {
  const html = useMemo(() => { const st = stageOf(votes); return plantSvg(votes ? st.index : -1, color, size, st.fill); }, [votes, color, size]);
  return <span className="habit-plant" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}
