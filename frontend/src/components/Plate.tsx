import clsx from "clsx";

const SIZES = {
  sm: { rim: "border-[1.5px] text-[13px]", strip: "w-3 pb-0.5 text-[5px]", text: "px-2 py-0.5" },
  md: { rim: "border-2 text-lg", strip: "w-4 pb-0.5 text-[6px]", text: "px-3 py-1" },
  lg: { rim: "border-[3px] text-3xl sm:text-4xl", strip: "w-7 pb-1 text-[9px]", text: "px-5 py-2" },
};

/** A number plate drawn the way Indian HSRP plates look: white face, black rim, blue IND strip. */
export default function Plate({
  text,
  size = "md",
  muted = false,
  india = true,
  className,
}: {
  text: string;
  size?: keyof typeof SIZES;
  muted?: boolean;
  /** Draw the blue IND strip. Off for plates that don't match an Indian format. */
  india?: boolean;
  className?: string;
}) {
  const s = SIZES[size];
  return (
    <span
      className={clsx(
        "inline-flex items-stretch overflow-hidden rounded-[5px] border-ink bg-white font-mono font-semibold tracking-[0.06em] text-ink",
        s.rim,
        muted && "opacity-60",
        className,
      )}
    >
      {india && (
        <span aria-hidden className={clsx("flex flex-col items-center justify-end bg-hsrp font-sans font-bold text-white", s.strip)}>
          IND
        </span>
      )}
      <span className={clsx("whitespace-nowrap", s.text)}>{text || "--"}</span>
    </span>
  );
}
