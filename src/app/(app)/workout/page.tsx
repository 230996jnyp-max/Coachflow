"use client";

import { Dumbbell, HeartPulse, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar, Button, Card, Field, PageHeader, Select } from "@/components/ui";
import { AssignedWorkouts } from "@/components/plan/AssignedWorkouts";
import { WorkoutHub } from "@/components/workout/WorkoutHub";
import { useViewer } from "@/lib/hooks";
import { startWorkout } from "@/lib/store";

export default function WorkoutPage() {
  const { db, user, isTrainer, clients } = useViewer();
  const router = useRouter();
  const [picked, setPicked] = useState<string>("");

  if (!user) return null;

  if (!isTrainer) {
    return (
      <div>
        <PageHeader title="Workout" subtitle="Log a session, load a routine or review your history" />
        <div className="mb-8 empty:hidden">
          <AssignedWorkouts />
        </div>
        <WorkoutHub clientId={user.id} />
      </div>
    );
  }

  const active = clients.filter((c) => !c.profile.archived);
  const clientId = picked || active[0]?.user.id || "";
  const chosen = clients.find((c) => c.user.id === clientId);
  // A coach's own workout in progress (My training), so the card offers to resume it instead of starting another.
  const ownActive = db.workouts.find((w) => w.status === "ACTIVE" && w.clientId === user.id);
  const startOwn = () => {
    const id = ownActive?.id ?? startWorkout({ clientId: user.id, loggedBy: user.role, loggedById: user.id, title: "My workout" });
    router.push(`/workout/${id}`);
  };

  /** The coach's own training, right under logging for a client, so it's one tap on a phone (it's private: My training). */
  const trainYourself = (
    <Card className="mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center" data-tour="workout-self">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
        <HeartPulse size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">Train yourself</div>
        <div className="text-sm text-muted">Log your own workout. It&apos;s private to you and saved in My training.</div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={startOwn}>
          {ownActive ? <Dumbbell size={16} /> : <Play size={16} />} {ownActive ? "Resume my workout" : "Start my workout"}
        </Button>
        <Link href="/my-training" className="inline-flex min-h-10 items-center rounded-xl border border-line bg-field px-3 text-sm font-semibold text-ink hover:border-accent/50">
          Routines &amp; history
        </Link>
      </div>
    </Card>
  );

  return (
    <div>
      <PageHeader
        title="Workout"
        subtitle="Log for a client, or train yourself"
        actions={
          <Link href="/programs">
            <Button variant="secondary">Programs</Button>
          </Link>
        }
      />
      {active.length === 0 ? (
        <>
          <p className="mb-4 text-sm text-muted">Add a client first to log workouts for them.</p>
          {trainYourself}
        </>
      ) : (
        <>
          <div className="mb-4 flex items-end gap-3">
            {chosen && <Avatar name={chosen.user.name} size={44} className="mb-0.5" />}
            <div className="flex-1 sm:max-w-xs">
              <Field label="Logging for client">
                <Select value={clientId} onChange={(e) => setPicked(e.target.value)}>
                  {active.map((c) => (
                    <option key={c.user.id} value={c.user.id}>
                      {c.user.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
          {trainYourself}
          {chosen && <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">For {chosen.user.name}</h2>}
          <WorkoutHub key={clientId} clientId={clientId} />
        </>
      )}
    </div>
  );
}
