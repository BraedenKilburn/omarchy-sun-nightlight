---- MODULE IconSync ----
\* Which hyprsunset is running, what it shows, and what the bar icon shows. The watcher
\* follows hyprsunset.service's journal, so it hears only the service's copy.
EXTENDS Naturals
CONSTANTS MaxSteps,
          Poll      \* FALSE: as at 8d3d1e3. TRUE: now, the watcher also refreshes every quiet minute
VARIABLES owner,    \* "service" or "outside"
          night,    \* what the schedule says now
          screen,   \* what hyprsunset applies (TRUE = warm)
          icon,     \* what the bar shows (TRUE = on)
          pending,  \* a refresh is on its way
          steps
vars == <<owner, night, screen, icon, pending, steps>>

Init == owner = "service" /\ night = FALSE /\ screen = FALSE /\ icon = FALSE
        /\ pending = FALSE /\ steps = 0

Step == steps < MaxSteps /\ steps' = steps + 1
Heard == owner' = "service" \/ pending

\* Sunset or sunrise.
Switch == Step /\ night' = ~night /\ screen' = ~night /\ UNCHANGED <<owner, icon>>
          /\ pending' = Heard
\* omarchy-toggle-nightlight always sends its own refresh.
Toggle == Step /\ screen' = ~screen /\ pending' = TRUE /\ UNCHANGED <<owner, night, icon>>
\* omarchy restart hyprsunset: pkill, then a copy outside the service.
OutsideRestart == Step /\ owner' = "outside"
                  /\ screen' = night /\ pending' = Heard /\ UNCHANGED <<night, icon>>
\* The noon run changed the times, so hyprsunset.service restarts and kills any other copy.
NoonRestart == Step /\ owner' = "service" /\ screen' = night /\ pending' = TRUE
               /\ UNCHANGED <<night, icon>>
Refresh == pending /\ icon' = screen /\ pending' = FALSE /\ UNCHANGED <<owner, night, screen, steps>>
Minute == Poll /\ icon # screen /\ icon' = screen /\ UNCHANGED <<owner, night, screen, pending, steps>>
Done == steps = MaxSteps /\ ~pending /\ UNCHANGED vars

Next == Switch \/ Toggle \/ OutsideRestart \/ NoonRestart \/ Refresh \/ Minute \/ Done
Spec == Init /\ [][Next]_vars /\ WF_vars(Refresh) /\ WF_vars(Minute)

TypeOK == /\ owner \in {"service", "outside"} /\ night \in BOOLEAN /\ screen \in BOOLEAN
          /\ icon \in BOOLEAN /\ pending \in BOOLEAN /\ steps \in 0..MaxSteps
\* Events are bounded by MaxSteps, so this says the icon is right once things settle.
IconCatchesUp == <>[](icon = screen)
====
