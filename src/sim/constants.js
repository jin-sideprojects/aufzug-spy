// All tuning numbers for the simulation. Units: floors, px (logical), ticks (1/60 s).
export const TICK_HZ = 60;
export const FLOOR_PX = 320;
export const COL_PX = 90;
export const COLS = 12;                 // building width = COLS * COL_PX = 1080
export const VISIBLE_FLOORS = 4.5;

export const WALK_SPEED = 300;          // px/s

// ---- elevators (Task 3) ----
export const ELEV_SPEED = { manual: 2.4, cargo: 1.2, auto: 1.6 }; // floors/s
export const ELEV_ACCEL = 12;           // floors/s² speeding up (snappy start)
export const ELEV_BRAKE = 30;           // floors/s² slowing down: release ▲/▼ → stops in ≤5 ticks
export const STOP_TOLERANCE = 0.06;     // floors: stopped within this of a floor → snaps + doors open
export const DOOR_TICKS = 12;
export const AUTO_WAIT_TICKS = 90;      // auto: total stop time at a floor (doors open+close included)
export const LATE_BOARD_WINDOW = 0.25;  // last 25% of the closing doors = timing bonus

// ---- player (Task 4) ----
export const JUMP_TICKS = 36;
export const JUMP_HEIGHT_PX = 110;
export const DOORWAY_MARGIN_PX = 10;    // a shaft blocks/boards from COL_PX/2 + this around its centre
export const ANIM_SECONDS = { idle: 3, walk: 0.9, duck: 2, ride: 3, door: 1, dead: 1 }; // one rig loop

// Live-tunable copy of the elevator feel numbers. The sim reads ONLY this object.
// Dev panel (?tune=1) edits it; changing it mid-run breaks replay determinism (dev only).
export const TUNING = { ELEV_SPEED: { ...ELEV_SPEED }, ELEV_ACCEL, ELEV_BRAKE, STOP_TOLERANCE };

// ---- calling an empty elevator ----
export const CALL_SPEED = 0.8;          // floors/s (cargo comes at half); clearly slower than driving
export const CALL_HOLD_TICKS = 180;     // a called car waits this long with doors open, then closes and parks
export const CALL_REFUSE_TICKS = 45;    // red lamp blink when a call is refused
export const CALL_RANGE_PX = 60;        // "just in front of the shaft": up to this far outside the doorway
TUNING.CALL_SPEED = CALL_SPEED;

// ---- documents & escape (Task 6) ----
export const DOOR_ENTER_TICKS = 30;     // time spent inside a red door grabbing the documents
export const DOOR_REACH_PX = 30;        // stand within this of a door's centre to enter it
export const EXIT_REACH_PX = 30;        // reach the exit column's centre within this to escape
