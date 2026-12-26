import { useEffect, useRef } from "react";
import walkers from "@/assets/daylight/village/walkers.webp";

type Person = 6 | 7;

// Pivots in the original transparent artwork. The denim leg already leans
// slightly back. Align its long axis before applying the joint rotations.
const costume = {
  6: { body: 396, hip: 295, knee: 296, ankle: 295, sole: 1183, lean: 0 },
  7: { body: 976, hip: 957, knee: 930, ankle: 905, sole: 1170, lean: -6 },
};

function Piece({
  x,
  y,
  width,
  height,
  cx,
  cy,
  scale = 0.19,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  scale?: number;
}) {
  return (
    <svg
      x={(x - cx) * scale}
      y={(y - cy) * scale}
      width={width * scale}
      height={height * scale}
      viewBox={`${x} ${y} ${width} ${height}`}
      overflow="hidden"
    >
      <image href={walkers.src} width={walkers.width} height={walkers.height} />
    </svg>
  );
}

function Leg({ person }: { person: Person }) {
  const { hip, knee, ankle, sole } = costume[person];
  return (
    <>
      <g data-joint="thigh">
        <Piece
          x={hip - 119}
          y={635}
          width={238}
          height={325}
          cx={hip}
          cy={661}
        />
      </g>
      <g data-joint="shin">
        <Piece
          x={knee - 119}
          y={877}
          width={238}
          height={sole - 877 + 12}
          cx={knee}
          cy={920}
        />
      </g>
      <g data-joint="shoe">
        <Piece
          x={ankle - 112}
          y={sole - 20}
          width={264}
          height={1266 - sole}
          cx={ankle}
          cy={sole}
        />
      </g>
    </>
  );
}

const pose = (x: number, y: number, angle: number) =>
  `translate(${x}px, ${y}px) rotate(${angle}deg)`;
const tilt = (x: number, y: number) => (-Math.atan2(x, y) * 180) / Math.PI;

// Two equal-length bones. Solve the knee forward from the planted ankle
// instead of moving a shoe through the pavement with a pendulum swing.
function legPose(
  person: Person,
  hip: number,
  x: number,
  lift: number,
  roll: number,
) {
  const { lean, sole } = costume[person];
  const ankle = 200 - (1243 - sole) * 0.19 - lift;
  const y = ankle - hip;
  const bend = Math.sqrt(Math.max(0, 49 ** 2 / (x * x + y * y) - 0.25));
  const kneeX = x / 2 + y * bend;
  const kneeY = y / 2 - x * bend;
  return {
    thigh: pose(100, hip, tilt(kneeX, kneeY) + lean),
    shin: pose(100 + kneeX, hip + kneeY, tilt(x - kneeX, y - kneeY) + lean),
    shoe: pose(100 + x, ankle, roll),
  };
}

function walk(person: Person, root: HTMLDivElement) {
  const scarf = person === 6;
  const stride = scarf ? 52 : 48;
  const steps = scarf ? 5 : 4;
  const distance = steps * stride;
  const stepTime = scarf ? 545 : 610;
  const duration = (steps + 1) * stepTime + (scarf ? 3100 : 4750);
  const timing = {
    duration,
    delay: scarf ? -480 : -1190,
    iterations: Infinity,
  };
  const players: Animation[] = [];
  const path: Keyframe[] = [];
  const body: Keyframe[] = [];
  const legs = Array.from({ length: 2 }, () => ({
    thigh: [] as Keyframe[],
    shin: [] as Keyframe[],
    shoe: [] as Keyframe[],
  }));

  // The first and last footprints are close together so both feet come
  // to rest. Sample the joints once and let the browser tween the poses.
  const prints = [
    -7,
    7,
    ...Array.from({ length: steps - 1 }, (_, i) => (i + 1) * stride),
    distance - 7,
    distance + 7,
  ];
  for (let i = 0; i <= steps; i++) {
    for (let frame = i ? 1 : 0; frame <= 12; frame++) {
      const t = frame / 12;
      const offset = ((i + t) * stepTime) / duration;
      const [from, planted, to] = prints.slice(i, i + 3);
      const progress = i === 0 ? t * t : i === steps ? 1 - (1 - t) ** 2 : t;
      const x = (from + planted + (to - from) * progress) / 2;
      const swing = from + ((to - from) * (1 - Math.cos(t * Math.PI))) / 2;
      const rise = Math.sin(t * Math.PI);
      const weight = i === 0 ? t : i === steps ? 1 - t : 1;
      const heel = (1243 - costume[person].sole) * 0.19;
      const hip = 200 - heel - 97.65 + weight * (5 - 4.4 * rise);
      path.push({ offset, transform: `translateX(${x / 2}%)` });
      body.push({
        offset,
        transform: pose(100, hip, weight * (1.6 + Math.sin((i + t) * Math.PI))),
      });
      legs.forEach((leg, j) => {
        const moving = i % 2 === j;
        const joints = legPose(
          person,
          hip,
          (moving ? swing : planted) - x,
          moving ? 14 * rise : 0,
          moving ? 18 * Math.sin(2 * Math.PI * t) : 0,
        );
        for (const key of ["thigh", "shin", "shoe"] as const) {
          leg[key].push({ offset, transform: joints[key] });
        }
      });
    }
  }

  const outward = [...path, { offset: 1, transform: path.at(-1)!.transform }];
  const roundTrip = [1, -1].flatMap((direction, index) =>
    outward.map(({ offset, transform }) => ({
      offset: (index + Number(offset)) / 2,
      transform: `${direction === 1 ? "" : `translateX(${distance / 2}%) scaleX(-1)`} ${transform}`,
    })),
  );
  players.push(root.animate(roundTrip, { ...timing, duration: duration * 2 }));
  function play(target: Element, frames: Keyframe[]) {
    players.push(
      target.animate([...frames, { ...frames.at(-1), offset: 1 }], timing),
    );
  }
  play(root.querySelector("[data-body]")!, body);
  root.querySelectorAll("[data-leg]").forEach((leg, index) => {
    for (const joint of ["thigh", "shin", "shoe"] as const) {
      play(leg.querySelector(`[data-joint="${joint}"]`)!, legs[index][joint]);
    }
  });
  return players;
}

function Pedestrian({ person, paused }: { person: Person; paused: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const players = useRef<Animation[]>([]);
  useEffect(() => {
    players.current = walk(person, root.current!);
    return () => players.current.forEach((player) => player.cancel());
  }, [person]);
  useEffect(() => {
    players.current.forEach((player) =>
      paused ? player.pause() : player.play(),
    );
  }, [paused]);

  return (
    <div ref={root} className="street-walk" data-person={person}>
      <svg viewBox="0 0 200 200">
        <ellipse
          cx="100"
          cy="200"
          rx="42"
          ry="4"
          fill="currentColor"
          opacity=".15"
        />
        <g data-leg="far" style={{ filter: "brightness(.76)" }}>
          <Leg person={person} />
        </g>
        <g data-leg="near">
          <Leg person={person} />
        </g>
        <g data-body="">
          <Piece
            x={person === 6 ? 0 : 627}
            y={0}
            width={627}
            height={620}
            cx={costume[person].body}
            cy={532}
            scale={0.174}
          />
        </g>
      </svg>
    </div>
  );
}

export function Pedestrians({ paused }: { paused: boolean }) {
  return (
    <div className="street-crossing">
      <Pedestrian person={7} paused={paused} />
      <Pedestrian person={6} paused={paused} />
    </div>
  );
}
