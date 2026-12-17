import { padTwo, type CountdownSnapshot } from "@/lib/countdown";

export function CountdownPlaque({ snapshot }: { snapshot: CountdownSnapshot | null }) {
  const values = snapshot
    ? [snapshot.days, snapshot.hours, snapshot.minutes, snapshot.seconds]
    : [];

  return (
    <section className="countdown">
      <h1>{snapshot?.isChristmasDay ? "메리 크리스마스!" : "크리스마스까지"}</h1>
      {!snapshot?.isChristmasDay && (
        <div role="timer" className="clock">
          {["일", "시간", "분", "초"].map((unit, index) => (
            <span key={unit}>
              {snapshot ? (index === 0 ? values[index] : padTwo(values[index])) : "–"}
              <small>{unit}</small>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
