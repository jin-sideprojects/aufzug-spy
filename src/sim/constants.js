// All tuning numbers for the simulation. Units: floors, px (logical), ticks (1/60 s).
export const TICK_HZ = 60;
export const FLOOR_PX = 320;
export const COL_PX = 90;
export const COLS = 12;                 // building width = COLS * COL_PX = 1080
export const VISIBLE_FLOORS = 4.5;

export const WALK_SPEED = 360;          // px/s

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
export const BOARD_REACH_PX = 28;       // the player boards when this close to the shaft centre (was the whole doorway, 55 px)
export const DOORWAY_MARGIN_PX = 10;    // a shaft blocks/boards from COL_PX/2 + this around its centre
export const ANIM_SECONDS = { idle: 3, walk: 0.75, duck: 2, ride: 3, door: 1, dead: 1, run: 0.45 }; // one rig loop

// Live-tunable copy of the elevator feel numbers. The sim reads ONLY this object.
// Dev panel (?tune=1) edits it; changing it mid-run breaks replay determinism (dev only).
export const TUNING = { ELEV_SPEED: { ...ELEV_SPEED }, ELEV_ACCEL, ELEV_BRAKE, STOP_TOLERANCE };

// ---- calling an empty elevator ----
export const CALL_SPEED = 0.8;          // floors/s (cargo comes at half); clearly slower than driving
export const CALL_HOLD_TICKS = 180;     // a called car waits this long with doors open, then closes and parks
export const CALL_REFUSE_TICKS = 45;    // red lamp blink when a call is refused
export const CALL_PRESS_TICKS = 30;     // a pressed call arrow stays lit this long (an accepted call keeps it lit until arrival)
export const CALL_RANGE_PX = 60;        // "just in front of the shaft": up to this far outside the doorway
TUNING.CALL_SPEED = CALL_SPEED;

// ---- stop assist (final review) ----
export const STOP_ASSIST = 0.35;        // floors from the natural stop point to the nearest floor (was 0.32, ahead-only)        // floors: releasing ▲/▼ this close before a floor brakes exactly onto it
TUNING.STOP_ASSIST = STOP_ASSIST;

// ---- documents & escape (Task 6) ----
export const DOOR_ENTER_TICKS = 30;     // time spent inside a red door grabbing the documents
export const DOOR_REACH_PX = 30;        // stand within this of a door's centre to enter it
export const EXIT_REACH_PX = 30;        // reach the exit column's centre within this to escape

// ---- enemies & combat (Task 7) ----
export const BULLET_SPEED = 900;        // px/s
export const PLAYER_FIRE_COOLDOWN = 18;
export const ENEMY_FIRE_COOLDOWN = 60;
export const MAX_ENEMIES = 4;
export const ENEMY_SPAWN_TICKS = [120, 240];   // round 2: was [180, 360]
export const ENEMY_SPEED = 150;         // px/s
export const ENEMY_EMERGE_TICKS = 30;
export const ENEMY_AIM_TICKS = 20;      // telegraph: the aim pose shows high or low before the shot
export const ENEMY_SIGHT_PX = 700;
export const ENEMY_KEEP_PX = 160;       // enemies stop closing in at this distance
export const ENEMY_HIGH_SHOT = 0.7;     // chance an enemy shot is high (duck it); low = jump it
export const HIT_HALF_W = 24;
export const KICK_RANGE_PX = 44;
export const KICK_MIN_HEIGHT_PX = 10;
export const JUMP_CLEAR_PX = 60;        // jump at least this high to clear a low bullet
export const BODY_H = { stand: 0.62, duck: 0.4 }; // floors, for crushing
// floors above the floor line. up = a shot fired mid-jump: it flies at the hanging lights' height
// (lamp shade ~250 px up), over a standing body (BODY_H.stand), so it can hit lights but not enemies
export const BULLET_H = { high: 0.44, low: 0.29, up: 0.78 };
export const CAR_H_FLOORS = 0.86;
export const DEATH_TICKS = 48;          // 0.2 s grey + shatter, then status 'lost'
export const ENEMY_REMOVE_TICKS = 60;
export const DOOR_SPAWN_COOLDOWN = 600; // a blue door rests 10 s after an enemy came out of it (phone feedback: one door kept spawning)
export const SPAWN_NEAR_FLOORS = 3;     // spawns prefer doors within this many floors of the player
export const SPAWN_MIN_PX = 270;        // never spawn on the player's floor closer than this
// enemy variants (stages pick their mix with difficulty.variants = { fast, shield } chances)
export const FAST_SPEED = 1.5;          // fast agent: walk speed multiplier
export const FAST_AIM = 0.75;           // fast agent: aim (telegraph) time multiplier
export const SHIELD_SPEED = 0.7;        // shield agent: walk speed multiplier
export const FLASH_TICKS = 3;
export const SHOOT_POSE_TICKS = 10;

// ---- ceiling lights (Task 8) ----
export const LIGHT_FALL_TICKS = 20;
export const DARK_TICKS = 180;          // a floor stays dark this long after its light comes down
export const LIGHT_HIT_PX = 30;         // a jump-shot passing within this of a hanging light hits it
export const LIGHT_CRUSH_PX = 50;       // enemies within this of the light when it lands are out

// ---- stage rules (Task 9) ----
export const LIVES = 3;
export const STAGE_SECONDS = 300;       // clock for the time bonus (no fail when it runs out)
// armor: a timed one (hidden door) blocks every shot for ARMOR_TICKS; a floor item blocks one shot
export const ARMOR_TICKS = 1800;       // 30 s at 60 Hz
export const BOMB_HALF_W = 26;          // a corridor bomb sets off when the player is this close (and not jumping over it)
export const BOMB_CLEAR_PX = 40;        // jump at least this high above the floor to pass over a bomb
export const ITEM_REACH_PX = 40;        // duck within this of a floor item's centre to pick it up
export const SCORE = { doc: 500, enemy: 100, lateBoard: 200, perSecondLeft: 10, hidden: 1000, seal: 200 };
export const RESPAWN_OFFSET_PX = 5;     // respawn just outside the doorway of the last boarded shaft

// ---- running (Task 10) ----
export const RUN_FACTOR = 1.6;          // BTN.RUN while walking: WALK_SPEED * RUN_FACTOR

// ---- enemies ride elevators (round 2) ----
export const ENEMY_RIDE_SPEED = 0.75;   // enemy-driven cars travel at this fraction of the car's own speed

// ---- tap = one floor (phone feedback) ----
export const TAP_TICKS = 12;            // ▲/▼ held this long or less = move exactly one floor
TUNING.TAP_TICKS = TAP_TICKS;

// Round 5 (2026-11-28): jump hazards, security cameras, the alarm and the employee keycard
export const SHOCK_HALF_W = 40;          // electrified floor plate: deadly within this while on and touching the floor
export const SHOCK_CYCLE = 150;          // ticks per on/off cycle (phase shifted per column)
export const SHOCK_ON = 100;             // ticks of each cycle the plate is live
export const SHOCK_CLEAR_PX = 10;        // any real jump height keeps your feet off it
export const DRONE_SPEED = 90;           // px/s, patrol drone rolling between its two columns
export const DRONE_HALF_W = 24;
export const DRONE_CLEAR_PX = 40;        // jump at least this high to pass over a drone
export const LASER_HALF_W = 14;          // ankle-height tripwire laser
export const LASER_CLEAR_PX = 40;
export const LASER_REST = 120;           // a tripped laser stays off this long
export const CAM_SPEED = 180;            // px/s, the camera's light spot sweeping between its ends
export const CAM_DWELL_TICKS = 60;       // the spot rests this long at each end
export const CAM_SEE_PX = 70;            // spotted within this of the spot's centre
export const ALARM_TICKS = 420;          // 7 s, refilled while seen again
export const ALARM_FIRST_SPAWN = 20;     // the next enemy comes within this many ticks of an alarm
export const ALARM_SPAWN_FACTOR = 0.35;  // spawn interval multiplier during an alarm
export const ALARM_EXTRA_ENEMIES = 2;
export const CARD_TICKS = 3600;          // employee keycard: 60 s (1 min) of ignoring cameras and lasers
export const CARD_DROP_CHANCE = 0.1;     // a downed enemy drops a keycard (stages with cameras/lasers only)
