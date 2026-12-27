---- MODULE ScheduleUpdate ----
\* main.blood's update(): read, compare, write, restart. The file is the only record of
\* whether the restart is still owed. Being killed between the write and the restart is not
\* modelled.
EXTENDS Naturals
CONSTANTS MaxDay,
          RestoreOnFailure  \* FALSE: as at 8d3d1e3. TRUE: now, a failed restart puts the old file back
VARIABLES want,        \* the right schedule, one number per day
          conf,        \* the schedule in hyprsunset.conf
          running,     \* the schedule hyprsunset loaded
          old,         \* the file's schedule before this run wrote it
          pc,          \* "idle", "check", "restart"
          result       \* "none", "ok", "failed"
vars == <<want, conf, running, old, pc, result>>

Init == want = 1 /\ conf = 0 /\ running = 0 /\ old = 0 /\ pc = "idle" /\ result = "none"

NextDay == pc = "idle" /\ want < MaxDay /\ want' = want + 1 /\ result' = "none"
           /\ UNCHANGED <<conf, running, old, pc>>
Start == pc = "idle" /\ pc' = "check" /\ result' = "none" /\ UNCHANGED <<want, conf, running, old>>
Unchanged == pc = "check" /\ conf = want
             /\ pc' = "idle" /\ result' = "ok" /\ UNCHANGED <<want, conf, running, old>>
Write == pc = "check" /\ conf # want
         /\ old' = conf /\ conf' = want /\ pc' = "restart" /\ UNCHANGED <<want, running, result>>
Restart == pc = "restart" /\ running' = conf /\ pc' = "idle" /\ result' = "ok"
           /\ UNCHANGED <<want, conf, old>>
\* systemctl can't run or exits non-zero.
RestartFails == pc = "restart" /\ pc' = "idle" /\ result' = "failed"
                /\ conf' = (IF RestoreOnFailure THEN old ELSE conf)
                /\ UNCHANGED <<want, running, old>>

Next == NextDay \/ Start \/ Unchanged \/ Write \/ Restart \/ RestartFails
Spec == Init /\ [][Next]_vars

TypeOK == /\ want \in 1..MaxDay /\ conf \in 0..MaxDay /\ running \in 0..MaxDay
          /\ old \in 0..MaxDay
          /\ pc \in {"idle", "check", "restart"} /\ result \in {"none", "ok", "failed"}
\* A run that reports success leaves hyprsunset on the right schedule.
SuccessMeansApplied == result = "ok" => running = want
====
