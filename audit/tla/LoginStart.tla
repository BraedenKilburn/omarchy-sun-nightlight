---- MODULE LoginStart ----
\* One login. systemd queues every unit at once and runs each when the units it is
\* ordered after are done. A unit whose ConditionEnvironment fails is skipped for good.
CONSTANT AfterWaitenv   \* FALSE: the units at 8d3d1e3. TRUE: now, with After=wayland-session-waitenv.service
VARIABLES display,      \* WAYLAND_DISPLAY is in the user manager's environment
          timer,        \* "queued" -> "fired" (a missed noon, Persistent=true) or "quiet"
          sched, icon,  \* "queued" -> "ran"/"running" or "skipped"
          target,       \* graphical-session.target reached
          sunset        \* hyprsunset.service running
vars == <<display, timer, sched, icon, target, sunset>>

Init == /\ display = FALSE /\ timer = "queued" /\ sched = "queued" /\ icon = "queued"
        /\ target = FALSE /\ sunset = FALSE

MayStart == AfterWaitenv => display

Compositor == ~display /\ display' = TRUE /\ UNCHANGED <<timer, sched, icon, target, sunset>>
\* The timer has no condition. Firing only adds a start job, which merges with the queued one.
Timer == timer = "queued" /\ timer' \in {"fired", "quiet"}
         /\ UNCHANGED <<display, sched, icon, target, sunset>>
Sched == sched = "queued" /\ timer # "queued" /\ MayStart
         /\ sched' = (IF display THEN "ran" ELSE "skipped")
         /\ UNCHANGED <<display, timer, icon, target, sunset>>
Icon == icon = "queued" /\ MayStart
        /\ icon' = (IF display THEN "running" ELSE "skipped")
        /\ UNCHANGED <<display, timer, sched, target, sunset>>
Target == ~target /\ display /\ timer # "queued" /\ sched # "queued" /\ icon # "queued"
          /\ target' = TRUE /\ UNCHANGED <<display, timer, sched, icon, sunset>>
Hyprsunset == ~sunset /\ target /\ sunset' = TRUE
              /\ UNCHANGED <<display, timer, sched, icon, target>>
Done == sunset /\ UNCHANGED vars

Next == Compositor \/ Timer \/ Sched \/ Icon \/ Target \/ Hyprsunset \/ Done
Spec == Init /\ [][Next]_vars

TypeOK == /\ display \in BOOLEAN /\ target \in BOOLEAN /\ sunset \in BOOLEAN
          /\ timer \in {"queued", "fired", "quiet"}
          /\ sched \in {"queued", "ran", "skipped"} /\ icon \in {"queued", "running", "skipped"}
ScheduleUpdatedAtLogin == sunset => sched = "ran"
IconWatched == sunset => icon = "running"
====
