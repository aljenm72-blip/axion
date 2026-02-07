import type { CSSProperties } from "react";

type SpinnerProps = {
  /**
   * Overall diameter in pixels.
   */
  size?: number;
  /**
   * Optional label rendered beneath the spinner.
   */
  label?: string;
  className?: string;
};

export function Spinner({ size = 96, label, className }: SpinnerProps) {
  const thickness = Math.max(4, Math.round(size * 0.12));
  const dotSize = Math.round(size * 0.18);

  const styleVars = {
    "--spinner-size": `${size}px`,
    "--spinner-thickness": `${thickness}px`,
    "--spinner-dot": `${dotSize}px`,
  } as CSSProperties & {
    "--spinner-size": string;
    "--spinner-thickness": string;
    "--spinner-dot": string;
  };

  const accessibleLabel = label ?? "Loading";

  return (
    <div
      className={`spinner ${className ?? ""}`}
      style={styleVars}
      role="status"
      aria-live="polite"
      aria-label={accessibleLabel}
    >
      <div className="spinner__ring" aria-hidden="true">
        <span className="spinner__segment spinner__segment--primary" />
        <span className="spinner__segment spinner__segment--secondary" />
        <span className="spinner__dot" />
      </div>

      {label ? <span className="spinner__label">{label}</span> : null}

      <style jsx>{`
        .spinner {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
          text-align: center;
          color: var(--foreground);
        }

        .spinner__ring {
          position: relative;
          width: var(--spinner-size);
          aspect-ratio: 1 / 1;
        }

        .spinner__segment {
          position: absolute;
          inset: 0;
          border-radius: 999px;
          border: var(--spinner-thickness) solid transparent;
          mask: radial-gradient(
            farthest-side,
            transparent calc(100% - var(--spinner-thickness)),
            #000 calc(100% - var(--spinner-thickness) + 1px)
          );
          -webkit-mask: radial-gradient(
            farthest-side,
            transparent calc(100% - var(--spinner-thickness)),
            #000 calc(100% - var(--spinner-thickness) + 1px)
          );
        }

        .spinner__segment--primary {
          border-top-color: var(--accent-blue);
          border-right-color: var(--accent-blue);
          border-bottom-color: transparent;
          animation: spinner__spin 1.05s linear infinite;
        }

        .spinner__segment--secondary {
          border-top-color: var(--accent-gold);
          border-right-color: var(--accent-gold);
          opacity: 0.7;
          transform: rotate(120deg);
          animation: spinner__spin 1.35s linear infinite reverse;
        }

        .spinner__dot {
          position: absolute;
          width: var(--spinner-dot);
          height: var(--spinner-dot);
          border-radius: 999px;
          background: linear-gradient(
            135deg,
            var(--accent-gold),
            var(--accent-blue)
          );
          box-shadow: 0 0 12px rgba(0, 0, 0, 0.25);
          top: 0;
          left: 50%;
          transform: translate(-50%, -50%);
          animation: spinner__pulse 1.05s ease-in-out infinite;
        }

        .spinner__label {
          font-size: 0.85rem;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--foreground);
        }

        @keyframes spinner__spin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        @keyframes spinner__pulse {
          0%,
          100% {
            transform: translate(-50%, -50%) scale(1);
            opacity: 0.9;
          }
          50% {
            transform: translate(-50%, -50%) scale(1.2);
            opacity: 1;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .spinner__segment,
          .spinner__dot {
            animation-duration: 2.5s !important;
          }
        }
      `}</style>
    </div>
  );
}

export default Spinner;

