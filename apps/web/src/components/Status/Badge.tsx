import type { Mark, Tone } from "@web/products/format";

const TONE: Record<Tone, string> = {
  fail: "bg-fail-soft text-fail",
  pass: "bg-pass-soft text-pass",
  news: "bg-news-soft text-news",
  wait: "bg-wait-soft text-wait",
  plain: "bg-plain-soft text-plain",
};

export function Badge({ text, tone }: Mark) {
  return (
    <span
      className={`inline-flex min-h-6 items-center rounded px-2 text-[0.8125rem] font-semibold whitespace-nowrap ${TONE[tone]}`}
    >
      {text}
    </span>
  );
}

export function Badges({ marks }: { marks: Mark[] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {marks.map((mark) => (
        <Badge key={mark.text} {...mark} />
      ))}
    </span>
  );
}
