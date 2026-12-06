"use client";

import { Apple, Dumbbell, LineChart, Lock } from "lucide-react";
import { useState } from "react";
import { NutritionPage } from "@/components/nutrition/NutritionPage";
import { ProgressHub } from "@/components/progress/ProgressHub";
import { MyTrainingCard } from "@/components/training/MyTrainingCard";
import { PageHeader, Tabs } from "@/components/ui";
import { WorkoutHub } from "@/components/workout/WorkoutHub";
import { useViewer } from "@/lib/hooks";

type Tab = "workouts" | "progress" | "nutrition";

/**
 * A coach's, owner's or gym admin's own training: their workouts, progress and food diary. It is the same tools their clients use, on
 * their own account, and only they can see any of it. It is never counted in client numbers, attendance, billing or reports.
 */
export default function MyTrainingPage() {
  const { user, isTrainer } = useViewer();
  const [tab, setTab] = useState<Tab>("workouts");
  if (!user || !isTrainer) return null;

  return (
    <div>
      <PageHeader title="My training" subtitle="Your own workouts, progress and food diary" />
      <p className="-mt-4 mb-6 flex items-center gap-1.5 text-xs text-muted">
        <Lock size={12} className="shrink-0" /> Private to you. Your clients, your gym and CoachFlow&apos;s reports never see this.
      </p>
      <div className="mb-6">
        <MyTrainingCard />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "workouts", label: "Workouts", icon: <Dumbbell size={16} /> },
          { value: "progress", label: "Progress", icon: <LineChart size={16} /> },
          { value: "nutrition", label: "Nutrition", icon: <Apple size={16} /> },
        ]}
      />
      {tab === "workouts" && <WorkoutHub clientId={user.id} />}
      {tab === "progress" && <ProgressHub clientId={user.id} />}
      {tab === "nutrition" && <NutritionPage />}
    </div>
  );
}
