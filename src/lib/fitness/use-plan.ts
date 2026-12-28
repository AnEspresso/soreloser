import { useEffect, useMemo, useState } from "react";
import { recommendSchedule } from "./schedule.ts";
import { useFitness } from "./store.ts";

export function useTrainingPlan() {
  const profile = useFitness((state) => state.profile);
  const history = useFitness((state) => state.history);
  const schedule = useFitness((state) => state.schedule);
  const holds = useFitness((state) => state.holds);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return useMemo(() => {
    if (!profile) return null;
    return recommendSchedule({ now, profile, history, schedule, holds });
  }, [history, holds, now, profile, schedule]);
}
