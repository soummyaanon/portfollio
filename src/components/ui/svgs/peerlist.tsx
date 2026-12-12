import type { SVGProps } from "react";

/** svgl mark redrawn in the site's two inks: the badge takes `currentColor`, the glyph cut into it the page ground. */
export const Peerlist = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 56 56" fill="none" {...props}>
    <path d="M28 0C6.22222 0 0 6.22222 0 28C0 49.7778 6.23778 56 28 56C49.7622 56 56 49.7778 56 28C56 6.22222 49.7622 0 28 0Z" fill="currentColor" />
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M18 12H29.0769C36.2141 12 42 17.5716 42 24.4444C42 31.3173 36.2141 36.8889 29.0769 36.8889H25.3846V44H18V12ZM25.3846 29.7778H29.0769C32.1357 29.7778 34.6154 27.39 34.6154 24.4444C34.6154 21.4989 32.1357 19.1111 29.0769 19.1111H25.3846V29.7778Z"
      fill="var(--background)"
    />
  </svg>
);
