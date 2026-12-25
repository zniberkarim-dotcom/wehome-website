interface LogoProps {
  className?: string;
  height?: number;
}

export function Logo({ className = "", height = 40 }: LogoProps) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}images/wehome-logo.webp`}
      alt="WeHome"
      width={Math.round((height * 300) / 86)}
      height={height}
      style={{ height: `${height}px`, width: "auto" }}
      className={className}
    />
  );
}
