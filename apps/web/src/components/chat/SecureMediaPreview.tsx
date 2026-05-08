"use client";

import {
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import { AlertCircle, Download, FileText } from "lucide-react";
import WaveSurfer from "wavesurfer.js";
import { getStoredAccessToken } from "@/lib/auth-storage";
import { API_BASE_URL, apiUrl } from "@/lib/api";
import { useAppSettings } from "@/components/settings/AppSettingsProvider";

type SecureMediaPreviewProps = {
  url: string;
  fileName?: string | null;
  fileSize?: number | null;
  mediaKind?: "image" | "audio" | "video" | "file" | null;
  mimeType?: string | null;
  isMine: boolean;
  avatarUrl?: string | null;
  senderName?: string;
};

type MediaState = {
  objectUrl: string;
  fileName: string;
  mimeType: string;
};

type ExactIconProps = {
  className?: string;
};

const VOICE_MESSAGE_ICON_MARKUP = String.raw`<path d="M0 0 C5.23 4.889 5.42 9.172 5.695 16.094 C6.071 20.911 6.949 25.526 7.938 30.25 C8.108 31.097 8.278 31.943 8.453 32.815 C8.898 34.893 9.441 36.95 10 39 C10.66 39.33 11.32 39.66 12 40 C12.499 42.254 12.895 44.531 13.25 46.812 C14.39 53.514 15.994 59.987 17.938 66.5 C18.178 67.323 18.419 68.147 18.667 68.995 C20.288 74.31 22.412 79.093 25 84 C25.764 85.618 26.518 87.242 27.25 88.875 C27.585 89.615 27.92 90.355 28.266 91.117 C29 93 29 93 29 95 C29.66 95 30.32 95 31 95 C32.367 96.906 32.367 96.906 33.875 99.5 C34.143 99.96 34.143 99.96 35.5 102.289 C36.703 104.462 37.815 106.631 38.875 108.875 C45.94 123.354 56.999 136.159 67.507 148.273 C68.485 149.405 69.458 150.542 70.425 151.684 C75.107 157.15 80.12 162.24 85.23 167.306 C86.756 168.818 88.278 170.334 89.8 171.851 C93.03 175.07 96.265 178.285 99.5 181.5 C103.255 185.231 107.007 188.963 110.756 192.7 C112.242 194.18 113.731 195.656 115.221 197.133 C123.694 205.575 131.111 214.223 138 224 C138.763 225.072 139.526 226.145 140.312 227.25 C142.238 230.388 143.612 233.593 145 237 C145.325 237.624 145.65 238.248 145.984 238.891 C151.252 249.832 151.888 264.68 149 276.438 C146.849 282.349 142.888 287.134 139 292 C138.55 292.638 138.1 293.276 137.637 293.934 C125.51 310.19 101.721 315.109 83.209 318.87 C65.782 322.413 48.139 326.606 37 341.688 C34.051 346.882 33.945 352.212 35 358 C39.085 367.783 48.321 374.065 57 379.5 C66.944 385.741 74.186 391.315 77.566 402.949 C79.288 411.093 78.161 417.423 73.809 424.5 C65.11 436.524 50.197 440.934 36.516 444.941 C33.853 445.743 31.366 446.609 28.812 447.688 C24.482 449.406 19.945 449.828 15.344 450.375 C12.103 450.981 9.289 452.024 6.231 453.229 C1.994 454.693 -2.41 455.396 -6.812 456.188 C-7.753 456.365 -8.693 456.542 -9.662 456.725 C-16.551 458 -16.551 458 -20 458 C-18.621 460.757 -17.04 461.1 -14.258 462.391 C-13.273 462.853 -12.288 463.316 -11.273 463.793 C-10.234 464.274 -9.195 464.755 -8.125 465.25 C12.21 474.71 12.21 474.71 20.375 480.688 C22.736 482.405 25.034 484.02 27.566 485.477 C33.688 489.309 38.892 496.071 41 503 C42.016 508.952 41.674 513.663 38.5 518.875 C29.601 530.492 14.576 531.398 1.062 533.5 C-32.355 538.714 -32.355 538.714 -43.441 551.852 C-47.5 557.446 -47.848 562.195 -47 569 C-45.863 572.814 -44.553 576.428 -43.094 580.129 C-42 583 -42 583 -42 585 C-41.34 585 -40.68 585 -40 585 C-35.844 590.538 -32.403 596.512 -30 603 C-29.861 603.313 -29.861 603.313 -29.16 604.898 C-26.026 612.67 -25.419 621.834 -27.879 629.871 C-29.081 632.415 -30.422 634.672 -32 637 C-32.254 637.39 -32.254 637.39 -33.539 639.363 C-37.7 645.23 -42.749 649.446 -49 653 C-49.66 653 -50.32 653 -51 653 C-51.33 653.99 -51.66 654.98 -52 656 C-63.421 661.533 -78.471 663.471 -91 662 C-93.875 660.691 -93.875 660.691 -96 659 C-96.578 655.097 -96.358 652.767 -94.688 649.188 C-93 647 -93 647 -90 645 C-87.776 644.798 -85.544 644.687 -83.312 644.625 C-74.884 644.267 -67.088 642.285 -59 640 C-59 639.34 -59 638.68 -59 638 C-56.857 636.48 -54.617 635.171 -52.359 633.828 C-48.29 630.675 -46.255 627.583 -45.434 622.484 C-45.443 613.935 -46.563 608.274 -51 601 C-51.165 600.505 -51.165 600.505 -52 598 C-52.99 597.67 -53.98 597.34 -55 597 C-56.312 594.882 -57.426 592.86 -58.5 590.625 C-58.808 589.989 -59.115 589.352 -59.432 588.697 C-65.008 576.844 -67.634 563.387 -63.625 550.562 C-62 547 -62 547 -60 546 C-59.727 545.259 -59.453 544.518 -59.172 543.754 C-55.397 534.882 -45.536 528.405 -36.938 524.769 C-33.782 523.516 -30.557 522.494 -27.312 521.5 C-26.61 521.284 -25.908 521.068 -25.185 520.846 C-15.174 517.804 -5.216 515.587 5.123 514.001 C10.899 513.101 10.899 513.101 12 512 C13.849 511.766 15.705 511.587 17.562 511.438 C18.068 511.396 18.068 511.396 20.629 511.184 C21.411 511.123 22.194 511.062 23 511 C21.393 503.679 16.972 500.047 11.012 495.941 C1.53 489.901 -8.638 485.218 -18.812 480.48 C-21.91 479.03 -24.917 477.527 -27.867 475.797 C-30.611 474.223 -33.151 473.1 -36.125 472.062 C-40.402 470.421 -42.962 468.499 -46 465 C-46.99 464.34 -47.98 463.68 -49 463 C-50.018 459.146 -50.42 456.923 -48.75 453.25 C-45.079 448.53 -41.575 446.849 -35.938 444.938 C-35.177 444.674 -34.416 444.41 -33.633 444.138 C-28.738 442.479 -23.899 441.14 -18.785 440.324 C-17 440 -17 440 -15 439 C-12.114 438.76 -9.229 438.618 -6.336 438.477 C-3.566 438.081 -1.676 437.567 0.871 436.551 C5.012 434.9 9.043 434.197 13.438 433.562 C19.102 432.668 23.857 431.486 28.996 428.852 C32.561 427.337 36.162 427.244 40 427 C40 426.34 40 425.68 40 425 C40.724 424.758 41.449 424.515 42.195 424.266 C56.919 419.161 56.919 419.161 60 413 C60.665 408.944 61.05 406.546 58.711 403.102 C55.102 399.328 51.053 396.572 46.504 394.043 C46.008 393.699 45.511 393.355 45 393 C45 392.34 45 391.68 45 391 C44.113 390.746 43.226 390.492 42.312 390.23 C34.384 387.285 28.041 380.633 23 374 C23 373.34 23 372.68 23 372 C22.01 371.67 21.02 371.34 20 371 C15.347 360.822 14.297 350.09 17.898 339.473 C24.103 325.546 36.488 315.255 50.438 309.688 C51.22 309.403 52.002 309.118 52.809 308.824 C55 308 55 308 56.961 306.984 C63.868 303.65 72.05 302.772 79.562 301.5 C95.522 298.77 115.484 294.375 125.562 280.562 C125.997 279.883 126.431 279.204 126.879 278.504 C127.249 278.008 127.619 277.511 128 277 C128.66 277 129.32 277 130 277 C134.377 263.505 132.292 250.444 126 238 C115.616 220.309 98.695 204.078 83.09 190.863 C75.877 184.433 69.023 177.429 62.781 170.055 C60.553 167.485 58.208 165.037 55.875 162.562 C49.003 155.163 42.992 147.116 37 139 C36.489 138.309 35.978 137.618 35.451 136.906 C34.022 134.964 32.602 133.016 31.188 131.062 C30.761 130.477 30.334 129.892 29.894 129.29 C27 125.237 27 125.237 27 123 C26.34 123 25.68 123 25 123 C24.732 121.866 24.464 120.731 24.188 119.562 C23.796 118.387 23.404 117.211 23 116 C22.505 115.835 22.505 115.835 20 115 C18.641 112.262 18.641 112.262 17.25 108.688 C15.387 104.048 13.4 99.848 10.688 95.625 C7.081 89.667 4.64 83.383 2.188 76.875 C1.802 75.861 1.417 74.848 1.02 73.803 C-1.039 68.201 -2.621 62.758 -3.612 56.868 C-4 55 -4 55 -5 54 C-5.662 50.544 -6.241 47.082 -6.807 43.609 C-7.589 38.957 -8.688 34.538 -10 30 C-11.591 21.641 -13.302 12.491 -12 4 C-8.746 -0.339 -5.246 -1.03 0 0 Z " fill="#333333" transform="translate(223,116)"/>
<path d="M0 0 C-0.638 0.266 -1.276 0.531 -1.934 0.805 C-2.76 1.158 -3.586 1.511 -4.438 1.875 C-5.261 2.223 -6.085 2.571 -6.934 2.93 C-9 4 -9 4 -10 6 C-9.237 6.103 -8.474 6.206 -7.688 6.312 C-4.774 7.058 -3.97 7.845 -2 10 C-12.091 6.9 -12.091 6.9 -16 4 C-16 3.34 -16 2.68 -16 2 C-14.087 1.467 -12.169 0.949 -10.25 0.438 C-9.183 0.147 -8.115 -0.143 -7.016 -0.441 C-4.157 -0.971 -2.684 -0.984 0 0 Z " fill="#B1B1B1" transform="translate(219,572)"/>
<path d="M0 0 C-6.791 2.882 -13.478 4.132 -20.75 5.25 C-21.311 5.343 -21.311 5.343 -24.152 5.812 C-33.216 7.242 -33.216 7.242 -37 6 C-34.729 5.54 -32.459 5.082 -30.188 4.625 C-29.511 4.489 -28.834 4.352 -28.136 4.211 C-23.096 3.202 -18.046 2.282 -12.977 1.43 C-11 1 -11 1 -10 0 C-2.41 -1.205 -2.41 -1.205 0 0 Z " fill="#939494" transform="translate(245,628)"/>
<path d="M0 0 C0.66 0.33 1.32 0.66 2 1 C-1.958 5.825 -5.592 9.834 -11 13 C-9.464 9.319 -7.218 7.012 -4.375 4.25 C-3.558 3.451 -2.74 2.652 -1.898 1.828 C-1.585 1.526 -1.585 1.526 0 0 Z " fill="#5F5F5F" transform="translate(175,647)"/>
<path d="M0 0 C2.918 2.918 2.301 5.189 2.312 9.25 C2.329 10.555 2.346 11.859 2.363 13.203 C1.985 17.162 1.001 19.6 -1 23 C-1.66 23 -2.32 23 -3 23 C-2.691 22.237 -2.381 21.474 -2.062 20.688 C-0.229 16.049 0.122 12.244 0.062 7.312 C0.058 6.611 0.053 5.909 0.049 5.186 C0.037 3.457 0.019 1.728 0 0 Z " fill="#B1B2B2" transform="translate(300,517)"/>
<path d="M0 0 C-1.388 3.129 -3.011 5.282 -5.438 7.688 C-6.034 8.289 -6.631 8.891 -7.246 9.512 C-9 11 -9 11 -12 12 C-10.53 8.601 -8.62 6.35 -6 3.75 C-5.299 3.044 -4.597 2.337 -3.875 1.609 C-2 0 -2 0 0 0 Z " fill="#5A5A5A" transform="translate(259,435)"/>
<path d="M0 0 C2.309 2.195 3.847 3.983 4.33 7.194 C4.393 9.743 4.349 12.264 4.25 14.812 C4.232 15.696 4.214 16.58 4.195 17.49 C4.148 19.661 4.077 21.83 4 24 C3.67 24 3.34 24 3 24 C2.951 23.059 2.902 22.118 2.852 21.148 C2.777 19.903 2.702 18.658 2.625 17.375 C2.555 16.145 2.486 14.915 2.414 13.648 C2.017 10.152 1.14 7.309 0 4 C0 2.68 0 1.36 0 0 Z " fill="#A3A3A3" transform="translate(370,359)"/>
<path d="M0 0 C1.447 2.895 0.476 4.542 -0.375 7.625 C-1.646 12.442 -2.524 17.046 -3 22 C-3.33 22 -3.66 22 -4 22 C-4.386 14.482 -3.796 8.04 -1 1 C-0.67 0.67 -0.34 0.34 0 0 Z " fill="#908F90" transform="translate(243,452)"/>
<path d="M0 0 C-5.364 2.682 -9.01 3.315 -15 3 C-10.429 0.44 -5.141 -2.056 0 0 Z " fill="#9F9F9F" transform="translate(252,546)"/>
<path d="M0 0 C2 1 2 1 2.633 2.848 C2.795 3.579 2.958 4.309 3.125 5.062 C3.293 5.796 3.46 6.529 3.633 7.285 C3.754 7.851 3.875 8.417 4 9 C4.66 9 5.32 9 6 9 C6 10.65 6 12.3 6 14 C2.941 11.489 2.248 9.099 1.312 5.312 C1.061 4.319 0.81 3.325 0.551 2.301 C0.369 1.542 0.187 0.782 0 0 Z " fill="#9C9C9B" transform="translate(240,181)"/>
<path d="M0 0 C0.66 0.33 1.32 0.66 2 1 C1.07 2.152 0.131 3.297 -0.812 4.438 C-1.074 4.757 -1.074 4.757 -2.395 6.371 C-4 8 -4 8 -7 9 C-5.445 5.183 -2.964 2.808 0 0 Z " fill="#BEBFBE" transform="translate(186,660)"/>
<path d="M0 0 C-1.491 3.795 -3.757 5.61 -7 8 C-7 5 -7 5 -4.625 2.312 C-2 0 -2 0 0 0 Z " fill="#C7C7C7" transform="translate(270,448)"/>
<path d="M0 0 C0.66 0.33 1.32 0.66 2 1 C-0.97 2.65 -3.94 4.3 -7 6 C-7.66 5.34 -8.32 4.68 -9 4 C-7.546 3.303 -6.087 2.618 -4.625 1.938 C-4.219 1.746 -4.219 1.746 -2.164 0.777 C-1.45 0.521 -0.736 0.264 0 0 Z " fill="#767676" transform="translate(329,410)"/>
<path d="M0 0 C1.938 0.562 1.938 0.562 4 2 C4.75 5.625 4.75 5.625 5 9 C2.675 6.147 1.249 3.459 0 0 Z " fill="#B4B4B4" transform="translate(365,348)"/>`;
const VOICE_MESSAGE_ICON_VIEW_BOX = "0 0 448 839";

const VOICE_MESSAGE_SENT_ICON_MARKUP = String.raw`<path d="M0 0 C4.083 7.655 1.886 16.988 0.188 25.062 C-0.181 26.892 -0.548 28.721 -0.914 30.551 C-1.097 31.458 -1.281 32.365 -1.47 33.299 C-2.424 38.161 -3.241 43.046 -4.048 47.934 C-4.893 52.893 -4.893 52.893 -6 54 C-6.325 55.514 -6.609 57.037 -6.875 58.562 C-7.777 63.312 -9.178 67.528 -11 72 C-11.66 72 -12.32 72 -13 72 C-13.083 73.134 -13.165 74.269 -13.25 75.438 C-14.419 84.294 -19.546 92.054 -23.738 99.797 C-26.068 104.121 -28.134 108.456 -30 113 C-30.66 113 -31.32 113 -32 113 C-32.271 113.73 -32.542 114.461 -32.821 115.213 C-33.962 117.909 -35.258 120.153 -36.871 122.59 C-37.155 123.02 -37.155 123.02 -38.594 125.195 C-39.203 126.1 -39.811 127.005 -40.438 127.938 C-41.066 128.875 -41.695 129.813 -42.343 130.78 C-47.558 138.483 -53.05 145.853 -59 153 C-59.482 153.583 -59.964 154.167 -60.46 154.768 C-67.245 162.952 -74.376 170.593 -82 178 C-82.719 178.719 -83.438 179.438 -84.179 180.179 C-86.951 182.951 -89.734 185.71 -92.519 188.468 C-95.486 191.408 -98.448 194.354 -101.409 197.299 C-102.961 198.841 -104.514 200.381 -106.069 201.918 C-114.515 210.272 -122.798 218.526 -130 228 C-130.505 228.648 -131.01 229.295 -131.53 229.962 C-134.413 233.794 -136.28 237.564 -138 242 C-138.66 242 -139.32 242 -140 242 C-140.03 242.349 -140.03 242.349 -140.184 244.117 C-140.267 245.027 -140.351 245.937 -140.438 246.875 C-140.519 247.78 -140.6 248.685 -140.684 249.617 C-141 252 -141 252 -142 254 C-142.952 264.878 -141.976 272.622 -135.156 281.363 C-122.697 295.194 -103.343 298.653 -85.875 302 C-65.314 305.981 -45.569 312.927 -32.285 330.234 C-31.057 332.128 -29.973 333.965 -29 336 C-28.639 336.724 -28.278 337.449 -27.906 338.195 C-24.868 347.598 -26.022 359.595 -30.336 368.332 C-37.59 379.963 -48.781 387.264 -60.023 394.664 C-67.323 399.598 -67.323 399.598 -68.875 402.812 C-68.916 403.534 -68.957 404.256 -69 405 C-69.062 405.639 -69.062 405.639 -69.375 408.875 C-69.305 412.641 -68.28 414.915 -65.607 417.703 C-60.673 421.686 -54.292 423.817 -48.312 425.688 C-47.53 425.934 -46.747 426.18 -45.941 426.434 C-35.541 429.588 -24.939 432 -14.374 434.526 C-3.881 437.038 6.575 439.657 17 442.438 C17.622 442.602 17.622 442.602 20.773 443.437 C35.517 447.398 35.517 447.398 39 452 C40.439 457.755 40.439 457.755 39.297 460.996 C35.216 467.301 26.97 470.921 20 473 C19.01 473 18.02 473 17 473 C17 473.66 17 474.32 17 475 C15.732 475.506 14.46 476.005 13.188 476.5 C12.834 476.639 12.834 476.639 11.043 477.344 C9 478 9 478 6 478 C6 478.66 6 479.32 6 480 C3.648 481.275 1.293 482.545 -1.062 483.812 C-1.719 484.169 -2.376 484.525 -3.053 484.893 C-6.217 486.592 -9.323 488.135 -12.645 489.52 C-19.693 492.629 -27.204 497.881 -32 504 C-32.113 506.645 -32.113 506.645 -32 509 C-20.48 513.416 -9.207 515.493 3 517 C3.784 517.099 4.568 517.197 5.375 517.299 C7.25 517.534 9.125 517.768 11 518 C11 518.66 11 519.32 11 520 C11.547 520.031 11.547 520.031 14.312 520.188 C24.063 521.443 32.383 527.121 40 533 C40.77 533.592 41.539 534.183 42.332 534.793 C46.444 538.149 48.941 540.574 50 546 C50.66 546 51.32 546 52 546 C57.475 558.774 55.873 572.285 51 585 C50.34 585.99 49.68 586.98 49 588 C48.34 588 47.68 588 47 588 C46.773 588.66 46.546 589.32 46.312 590 C45.21 592.521 44.046 594.579 42.562 596.875 C40.251 600.472 38.626 604.052 37 608 C36.34 608.99 35.68 609.98 35 611 C34.043 617.127 34.175 622.564 37.562 627.875 C38.665 629.285 39.81 630.663 41 632 C41.483 632.565 41.967 633.129 42.465 633.711 C50.528 641.795 62.314 643.581 73.226 643.636 C77.68 643.697 80.433 644.288 84 647 C86.555 650.407 86.526 653.866 86 658 C82.036 661.28 78.142 661.508 73.188 661.438 C72.448 661.431 71.708 661.425 70.946 661.419 C60.123 661.12 50.321 658.518 41 653 C40.566 652.836 40.566 652.836 38.371 652.004 C29.044 648.055 22.695 638.455 18.371 629.703 C14.67 619.708 16.535 609.341 20.516 599.77 C22.072 596.865 23.889 594.522 26 592 C31.815 582.697 37.524 572.725 36.75 561.562 C36.683 560.45 36.616 559.338 36.547 558.191 C35.25 550.622 30.024 547.293 24.094 543.078 C14.865 536.879 4.748 535.152 -6 533 C-7.052 532.782 -8.104 532.564 -9.188 532.34 C-13.811 531.433 -18.296 530.896 -23 530.625 C-32.938 529.854 -42.047 526.374 -49 519 C-51.441 512.858 -50.937 503.812 -48.875 497.625 C-43.503 485.904 -28.646 475.592 -17.062 470.88 C-12.485 468.926 -8.071 466.607 -3.625 464.375 C-3.12 464.124 -3.12 464.124 -0.566 462.852 C0.391 462.372 1.349 461.892 2.336 461.398 C2.772 461.18 2.772 461.18 4.978 460.076 C7 459 7 459 8 458 C3.608 456.896 -0.785 455.793 -5.177 454.692 C-6.668 454.318 -8.159 453.944 -9.649 453.569 C-23.633 450.053 -23.633 450.053 -29.352 448.805 C-33 448 -33 448 -35.938 447 C-38.47 446.173 -40.705 445.689 -43.312 445.25 C-57.586 442.486 -72.394 437.286 -81.625 425.637 C-83 424 -83 424 -85 423 C-89.165 414.35 -89.237 404.971 -86.398 395.816 C-81.071 385.087 -69.864 378.571 -59.98 372.57 C-53.902 368.795 -47.184 364.128 -45 357 C-43.836 345.788 -43.836 345.788 -47 341 C-47.99 340.34 -48.98 339.68 -50 339 C-50.196 338.618 -50.196 338.618 -51.188 336.688 C-53.43 333.363 -55.893 332.028 -59.355 330.113 C-59.627 329.93 -59.627 329.93 -61 329 C-61 328.34 -61 327.68 -61 327 C-61.592 326.879 -62.183 326.758 -62.793 326.633 C-67.038 325.733 -71.024 324.795 -75 323 C-75 322.34 -75 321.68 -75 321 C-75.65 320.925 -76.299 320.85 -76.969 320.772 C-79.959 320.42 -82.948 320.054 -85.938 319.688 C-86.959 319.57 -87.981 319.452 -89.033 319.33 C-94.593 318.637 -99.666 317.646 -104.934 315.734 C-109.366 314.16 -113.986 313.189 -118.547 312.062 C-121.8 311.062 -124.161 309.834 -127 308 C-128.072 307.587 -129.145 307.175 -130.25 306.75 C-138.144 303.428 -143.96 297.27 -149.371 290.82 C-151 289 -151 289 -153 288 C-153.124 287.402 -153.248 286.804 -153.375 286.188 C-154 284 -154 284 -155.938 282.062 C-162.251 275.749 -161.197 264.606 -161.25 256.25 C-161.271 255.426 -161.291 254.603 -161.312 253.754 C-161.344 248.918 -160.98 246 -158 242 C-157.315 240.739 -156.647 239.468 -156 238.188 C-155.691 237.583 -155.381 236.978 -155.062 236.355 C-154 234 -154 234 -153.387 232.197 C-151.638 227.066 -149.316 223.29 -145.875 219.125 C-145.439 218.577 -145.004 218.029 -144.555 217.465 C-137.133 208.25 -128.92 199.781 -120.523 191.461 C-119.544 190.486 -118.565 189.51 -117.586 188.535 C-114.518 185.479 -111.447 182.426 -108.375 179.375 C-104.801 175.825 -101.23 172.274 -97.662 168.718 C-96.251 167.313 -94.837 165.912 -93.423 164.511 C-88.4 159.506 -83.594 154.401 -79 149 C-78.112 147.99 -77.223 146.981 -76.332 145.973 C-63.484 131.132 -51.795 114.589 -43 97 C-42.34 97 -41.68 97 -41 97 C-40.865 96.417 -40.729 95.835 -40.59 95.234 C-39.212 89.987 -37.377 85.736 -34.5 81.125 C-31.426 76.094 -29.835 71.562 -28.613 65.82 C-27.883 62.46 -26.82 59.291 -25.695 56.047 C-24.681 53.061 -23.84 50.039 -23 47 C-22.34 47 -21.68 47 -21 47 C-20.938 46.353 -20.938 46.353 -20.625 43.078 C-20.084 38.209 -19.092 33.52 -18 28.75 C-16.504 22.028 -15.526 15.574 -15.371 8.664 C-14.84 4.849 -13.305 2.063 -10.312 -0.375 C-6.719 -1.346 -3.656 -0.609 0 0 Z " fill="#333333" transform="translate(235,117)"/>
<path d="M0 0 C0 7.236 -9.887 14.012 -14.75 18.938 C-15.412 19.613 -16.074 20.288 -16.756 20.983 C-17.388 21.617 -18.021 22.25 -18.672 22.902 C-19.24 23.475 -19.808 24.047 -20.394 24.636 C-22 26 -22 26 -25 27 C-23.416 23.091 -20.734 20.476 -17.773 17.578 C-17.266 17.073 -16.758 16.568 -16.235 16.048 C-14.62 14.444 -12.997 12.847 -11.375 11.25 C-10.276 10.161 -9.177 9.071 -8.078 7.98 C-5.391 5.315 -2.697 2.656 0 0 Z " fill="#CCCBCC" transform="translate(138,309)"/>
<path d="M0 0 C0.934 3.01 1.044 3.867 0 7 C-0.26 10.85 -0.231 14.705 -0.25 18.562 C-0.271 19.61 -0.291 20.657 -0.312 21.736 C-0.347 28.666 0.594 34.497 3 41 C-3.117 35.15 -2.953 27.171 -3.203 19.141 C-3.224 17.51 -3.24 15.88 -3.25 14.25 C-3.26 13.838 -3.26 13.838 -3.312 11.754 C-3.343 6.972 -3.038 3.933 0 0 Z " fill="#8D8E8D" transform="translate(77,359)"/>
<path d="M0 0 C0.66 0.33 1.32 0.66 2 1 C2.054 3.542 2.094 6.083 2.125 8.625 C2.142 9.338 2.159 10.051 2.176 10.785 C2.217 15.331 1.533 18.68 0 23 C-0.957 27.527 -1.715 32.093 -2.5 36.652 C-2.665 37.566 -2.83 38.48 -3 39.422 C-3.072 39.837 -3.072 39.837 -3.438 41.94 C-4 44 -4 44 -6 46 C-5.854 45.133 -5.709 44.265 -5.559 43.372 C-5.044 40.267 -4.549 37.16 -4.062 34.051 C-3.89 32.956 -3.717 31.861 -3.539 30.732 C-3.178 28.441 -2.819 26.149 -2.461 23.857 C-2.288 22.766 -2.115 21.675 -1.938 20.551 C-1.782 19.557 -1.626 18.564 -1.465 17.54 C-1 15 -1 15 0 12 C0.069 9.939 0.085 7.875 0.062 5.812 C0.058 5.269 0.058 5.269 0.035 2.52 C0.024 1.688 0.012 0.857 0 0 Z " fill="#9F9F9F" transform="translate(236,120)"/>
<path d="M0 0 C2.385 1.837 2.97 2.862 3.617 5.855 C4.154 12.792 4.116 17.78 1 24 C0.312 25.646 -0.375 27.292 -1.062 28.938 C-2.743 32.871 -2.743 32.871 -5 34 C-4.565 32.666 -4.127 31.333 -3.688 30 C-3.552 29.586 -3.552 29.586 -2.867 27.488 C-2 25 -2 25 -1.133 23.043 C2.114 15.698 1.753 7.733 0 0 Z " fill="#C1C1C1" transform="translate(269,669)"/>
<path d="M0 0 C1.449 2.898 0.507 4.592 -0.312 7.688 C-0.599 8.77 -0.885 9.853 -1.18 10.969 C-1.45 11.969 -1.721 12.969 -2 14 C-2.309 15.217 -2.619 16.434 -2.938 17.688 C-4.304 21.948 -6.108 25.95 -8 30 C-8.33 30 -8.66 30 -9 30 C-9 28.35 -9 26.7 -9 25 C-8.34 25 -7.68 25 -7 25 C-6.951 24.678 -6.951 24.678 -6.703 23.051 C-3.462 3.462 -3.462 3.462 0 0 Z " fill="#D4D4D4" transform="translate(211,165)"/>
<path d="M0 0 C0.33 0.66 0.66 1.32 1 2 C0.67 2.99 0.34 3.98 0 5 C-0.07 7.573 -0.094 10.116 -0.062 12.688 C-0.058 13.389 -0.053 14.091 -0.049 14.814 C-0.037 16.543 -0.019 18.272 0 20 C-0.66 20 -1.32 20 -2 20 C-3.002 16.639 -3.197 13.501 -3.25 10 C-3.276 8.969 -3.302 7.938 -3.328 6.875 C-2.962 3.671 -2.146 2.349 0 0 Z " fill="#9B9C9C" transform="translate(186,614)"/>
<path d="M0 0 C0.66 0.33 1.32 0.66 2 1 C-2.035 5.811 -6.045 10.132 -11 14 C-11 11 -11 11 -8.594 8.301 C-7.57 7.297 -6.538 6.301 -5.5 5.312 C-4.975 4.801 -4.451 4.29 -3.91 3.764 C-2.613 2.502 -1.308 1.25 0 0 Z " fill="#5D5E5D" transform="translate(162,498)"/>
<path d="M0 0 C1.231 3.684 0.908 6.915 0.562 10.75 C0.461 11.92 0.359 13.091 0.254 14.297 C0.212 14.743 0.212 14.743 0 17 C-2 15 -2 15 -2.266 12.285 C-2.26 11.222 -2.255 10.158 -2.25 9.062 C-2.255 8.002 -2.26 6.941 -2.266 5.848 C-2 3 -2 3 0 0 Z " fill="#BABABA" transform="translate(271,725)"/>
<path d="M0 0 C2 1 2 1 3.117 2.98 C4.332 7.134 4.213 11.011 4.125 15.312 C4.116 16.148 4.107 16.984 4.098 17.846 C4.074 19.897 4.038 21.949 4 24 C3.67 24 3.34 24 3 24 C2.951 23.022 2.902 22.043 2.852 21.035 C2.441 13.838 1.841 6.997 0 0 Z " fill="#737273" transform="translate(204,452)"/>
<path d="M0 0 C-1.583 4.274 -4.506 6.265 -8 9 C-8 6 -8 6 -6.758 4.395 C-6.488 4.133 -6.488 4.133 -5.125 2.812 C-4.591 2.283 -4.058 1.753 -3.508 1.207 C-2 0 -2 0 0 0 Z " fill="#BDBCBD" transform="translate(211,614)"/>
<path d="M0 0 C0.66 0.33 1.32 0.66 2 1 C0.715 2.339 -0.579 3.671 -1.875 5 C-2.594 5.742 -3.314 6.485 -4.055 7.25 C-6 9 -6 9 -8 9 C-6.417 4.726 -3.494 2.735 0 0 Z " fill="#BEBEBE" transform="translate(174,511)"/>
<path d="M0 0 C4.318 0.508 8.033 1.197 12 3 C10.312 4.188 10.312 4.188 8 5 C5.438 3.75 5.438 3.75 3 2 C2.01 1.34 1.02 0.68 0 0 Z " fill="#CCCCCC" transform="translate(232,572)"/>
<path d="M0 0 C0.33 0.66 0.66 1.32 1 2 C0.223 4.164 0.223 4.164 -0.938 6.625 C-1.318 7.442 -1.698 8.26 -2.09 9.102 C-2.39 9.728 -2.691 10.355 -3 11 C-3.33 11 -3.66 11 -4 11 C-4 9.35 -4 7.7 -4 6 C-3.34 6 -2.68 6 -2 6 C-1.34 4.02 -0.68 2.04 0 0 Z " fill="#9B9C9B" transform="translate(206,184)"/>`;
const VOICE_MESSAGE_SENT_ICON_VIEW_BOX = "0 0 448 839";

function ExactSvgIcon({
  className = "h-8 w-8",
  markup,
  viewBox,
}: ExactIconProps & { markup: string; viewBox: string }) {
  return (
    <svg
      viewBox={viewBox}
      className={className}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

function VoiceMessageIcon({ className = "h-12 w-7" }: ExactIconProps) {
  return (
    <ExactSvgIcon
      className={className}
      markup={VOICE_MESSAGE_ICON_MARKUP}
      viewBox={VOICE_MESSAGE_ICON_VIEW_BOX}
    />
  );
}

function VoiceMessageSentIcon({ className = "h-12 w-7" }: ExactIconProps) {
  return (
    <ExactSvgIcon
      className={className}
      markup={VOICE_MESSAGE_SENT_ICON_MARKUP}
      viewBox={VOICE_MESSAGE_SENT_ICON_VIEW_BOX}
    />
  );
}

function normalizeMediaUrl(url: string) {
  if (url.startsWith("http://localhost:4000")) {
    return url.replace("http://localhost:4000", API_BASE_URL);
  }

  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  return apiUrl(url);
}

function formatMediaDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";

  const safeSeconds = Math.floor(seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

function formatFileSize(size?: number | null) {
  if (!Number.isFinite(size ?? 0) || !size || size <= 0) return "";

  const units = ["B", "KB", "MB", "GB"];
  let value = size;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function normalizeMimeType(value?: string | null) {
  return value?.split(";")[0]?.trim().toLowerCase() ?? "";
}

function getResolvedMediaKind(
  mediaKind?: SecureMediaPreviewProps["mediaKind"],
  mimeType?: string | null,
) {
  if (mediaKind) return mediaKind;

  const normalizedMimeType = normalizeMimeType(mimeType);

  if (normalizedMimeType.startsWith("image/")) return "image";
  if (normalizedMimeType.startsWith("audio/")) return "audio";
  if (normalizedMimeType.startsWith("video/")) return "video";

  return "file";
}

function getSelectedFrameClasses(frameStyle: string) {
  if (frameStyle === "circle") return "rounded-full";
  if (frameStyle === "curved-rhombus") return "rotate-45 rounded-[22%]";
  return "rounded-[34px]";
}

function LoadingMediaSkeleton({ isMine }: { isMine: boolean }) {
  return (
    <div
      className={`mt-2 inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-xs ${
        isMine ? "bg-white/15 text-white/80" : "bg-white text-[#6B7280]"
      }`}
    >
      <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
      Loading media...
    </div>
  );
}

function FileAttachmentCard({
  fileName,
  fileSize,
  mimeType,
  objectUrl,
  sourceUrl,
  errorMessage,
  isMine,
}: {
  fileName: string;
  fileSize?: number | null;
  mimeType?: string | null;
  objectUrl?: string | null;
  sourceUrl?: string | null;
  errorMessage?: string;
  isMine: boolean;
}) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const sizeLabel = formatFileSize(fileSize);
  const detailLabel = [mimeType, sizeLabel].filter(Boolean).join(" · ");
  const canDownload = Boolean(objectUrl || sourceUrl);

  const handleDownload = useCallback(async () => {
    if (objectUrl) {
      return;
    }

    if (!sourceUrl || isDownloading) {
      return;
    }

    try {
      setIsDownloading(true);
      setDownloadError("");

      const token = getStoredAccessToken();
      const response = await fetch(normalizeMediaUrl(sourceUrl), {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      if (!response.ok) {
        throw new Error("Could not download file.");
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = fileName || "attachment";
      anchor.rel = "noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (error) {
      console.error(error);
      setDownloadError(
        error instanceof Error ? error.message : "Could not download file.",
      );
    } finally {
      setIsDownloading(false);
    }
  }, [fileName, isDownloading, objectUrl, sourceUrl]);
  const visibleError = errorMessage || downloadError;

  return (
    <div
      className={`mt-2 flex max-w-[min(360px,calc(100vw-56px))] items-center gap-3 rounded-[22px] px-3 py-3 shadow-sm ${
        isMine
          ? "border border-[#2A9FD6]/15 bg-white text-[#1F2937]"
          : "bg-white text-[#1F2937]"
      }`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
          isMine ? "bg-[#EFFFFD] text-[#2A9FD6]" : "bg-[#EFFFFD] text-[#2A9FD6]"
        }`}
        aria-hidden="true"
      >
        {visibleError ? (
          <AlertCircle className="h-5 w-5" />
        ) : (
          <FileText className="h-5 w-5" />
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {fileName || "Attachment"}
        </span>
        <span
          className={`mt-0.5 block truncate text-xs ${
            isMine ? "text-[#6B7280]" : "text-[#6B7280]"
          }`}
        >
          {visibleError ||
            (isDownloading ? "Downloading..." : detailLabel) ||
            "File attachment"}
        </span>
      </span>

      {objectUrl ? (
        <a
          href={objectUrl}
          download={fileName || "attachment"}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
            isMine
              ? "bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]"
              : "bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]"
          }`}
          aria-label="Download file"
          title="Download"
        >
          <Download className="h-4 w-4" />
        </a>
      ) : canDownload ? (
        <button
          type="button"
          onClick={handleDownload}
          disabled={isDownloading}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${
            isMine
              ? "bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]"
              : "bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]"
          }`}
          aria-label="Download file"
          title="Download"
        >
          <Download className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

function BubbleAvatar({
  avatarUrl,
  senderName,
}: {
  avatarUrl?: string | null;
  senderName?: string;
}) {
  const fallback = (senderName?.trim()?.charAt(0) || "B").toUpperCase();

  return (
    <div className="relative h-[42px] w-[42px] shrink-0 overflow-hidden rounded-full bg-[#DFF7F2] shadow-[0_3px_10px_rgba(15,23,42,0.12)] ring-2 ring-white">
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={senderName || "Avatar"}
          fill
          className="object-cover"
          unoptimized
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#DFF7F2] text-sm font-bold text-[#127C82]">
          {fallback}
        </div>
      )}
    </div>
  );
}

function VoiceMessagePlayer({
  media,
  avatarUrl,
  senderName,
  isMine,
}: {
  media: MediaState;
  avatarUrl?: string | null;
  senderName?: string;
  isMine: boolean;
}) {
  const waveformRef = useRef<HTMLDivElement | null>(null);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const rafRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const safeCurrentTime = Number.isFinite(currentTime)
    ? Math.max(0, Math.min(currentTime, safeDuration || currentTime))
    : 0;

  const stopAnimationLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startAnimationLoop = useCallback(() => {
    stopAnimationLoop();

    const tick = () => {
      const wavesurfer = wavesurferRef.current;
      if (!wavesurfer) return;

      const nextDuration = wavesurfer.getDuration();
      const nextTime = wavesurfer.getCurrentTime();

      if (Number.isFinite(nextDuration) && nextDuration > 0) {
        setDuration(nextDuration);
      }

      if (Number.isFinite(nextTime) && nextTime >= 0) {
        setCurrentTime(nextTime);
      }

      if (wavesurfer.isPlaying()) {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [stopAnimationLoop]);

  const updateFromPlayer = useCallback(() => {
    const wavesurfer = wavesurferRef.current;
    if (!wavesurfer) return;

    const nextDuration = wavesurfer.getDuration();
    const nextTime = wavesurfer.getCurrentTime();

    if (Number.isFinite(nextDuration) && nextDuration > 0) {
      setDuration(nextDuration);
    }

    if (Number.isFinite(nextTime) && nextTime >= 0) {
      setCurrentTime(nextTime);
    }
  }, []);

  useEffect(() => {
    const container = waveformRef.current;
    if (!container || !media.objectUrl) return;

    stopAnimationLoop();

    const wavesurfer = WaveSurfer.create({
      container,
      url: media.objectUrl,
      waveColor: isMine ? "rgba(255,255,255,0.42)" : "#BDEEFF",
      progressColor: isMine ? "#9BEEFF" : "#23C8F3",
      cursorWidth: 0,
      height: 38,
      barWidth: 3,
      barGap: 4,
      barRadius: 999,
      normalize: true,
      interact: false,
      dragToSeek: false,
    });

    wavesurferRef.current = wavesurfer;

    const readFromCurrentPlayer = () => {
      const nextDuration = wavesurfer.getDuration();
      const nextTime = wavesurfer.getCurrentTime();

      if (Number.isFinite(nextDuration) && nextDuration > 0) {
        setDuration(nextDuration);
      }

      if (Number.isFinite(nextTime) && nextTime >= 0) {
        setCurrentTime(nextTime);
      }
    };

    const unsubscribers = [
      wavesurfer.on("ready", (readyDuration) => {
        setIsReady(true);

        if (Number.isFinite(readyDuration) && readyDuration > 0) {
          setDuration(readyDuration);
        } else {
          readFromCurrentPlayer();
        }

        setCurrentTime(0);
      }),
      wavesurfer.on("play", () => {
        setIsPlaying(true);
        startAnimationLoop();
      }),
      wavesurfer.on("pause", () => {
        setIsPlaying(false);
        stopAnimationLoop();
        readFromCurrentPlayer();
      }),
      wavesurfer.on("finish", () => {
        setIsPlaying(false);
        stopAnimationLoop();
        setCurrentTime(0);
        wavesurfer.seekTo(0);
      }),
      wavesurfer.on("timeupdate", (time) => {
        if (Number.isFinite(time) && time >= 0) {
          setCurrentTime(time);
        }
      }),
      wavesurfer.on("error", (error) => {
        console.error("WaveSurfer voice message error:", error);
        setIsReady(false);
      }),
    ];

    return () => {
      stopAnimationLoop();
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      wavesurfer.destroy();
      wavesurferRef.current = null;
    };
  }, [isMine, media.objectUrl, startAnimationLoop, stopAnimationLoop]);

  async function togglePlayback() {
    const wavesurfer = wavesurferRef.current;
    if (!wavesurfer || !isReady) return;

    try {
      await wavesurfer.playPause();
    } catch (error) {
      console.error("Could not play voice message:", error);
      setIsPlaying(false);
      stopAnimationLoop();
    }
  }

  function seekToRatio(ratio: number) {
    const wavesurfer = wavesurferRef.current;
    const nextDuration = wavesurfer?.getDuration() || safeDuration;

    if (!wavesurfer || !Number.isFinite(nextDuration) || nextDuration <= 0) {
      return;
    }

    const safeRatio = Math.max(0, Math.min(1, ratio));
    const nextTime = safeRatio * nextDuration;

    wavesurfer.seekTo(safeRatio);
    setCurrentTime(nextTime);
  }

  function seekFromClientX(clientX: number) {
    const slider = sliderRef.current;
    if (!slider) return;

    const rect = slider.getBoundingClientRect();
    if (!Number.isFinite(rect.width) || rect.width <= 0) return;

    const rawRatio = Math.max(
      0,
      Math.min(1, (clientX - rect.left) / rect.width),
    );
    const nextRatio = isMine ? 1 - rawRatio : rawRatio;

    seekToRatio(nextRatio);
  }

  function seekBy(seconds: number) {
    const wavesurfer = wavesurferRef.current;
    const nextDuration = wavesurfer?.getDuration() || safeDuration;

    if (!wavesurfer || !Number.isFinite(nextDuration) || nextDuration <= 0) {
      return;
    }

    const nextTime = Math.min(
      Math.max(wavesurfer.getCurrentTime() + seconds, 0),
      nextDuration,
    );

    if (!Number.isFinite(nextTime)) return;

    wavesurfer.seekTo(nextTime / nextDuration);
    setCurrentTime(nextTime);
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    isDraggingRef.current = false;
    setIsDragging(false);
    updateFromPlayer();
  }

  const icon = isMine ? (
    <VoiceMessageSentIcon className="h-[40px] w-[26px]" />
  ) : (
    <VoiceMessageIcon className="h-[40px] w-[26px]" />
  );

  return (
    <div
      className={`mt-2 w-[min(460px,calc(100vw-48px))] max-w-full min-w-[330px] ${
        isMine ? "ml-auto" : "mr-auto"
      }`}
    >
      <div
        className={`relative h-[72px] rounded-full ${
          isMine
            ? "bg-[#2FA3D7] shadow-[0_8px_20px_rgba(42,159,214,0.2)]"
            : "bg-[#F7FCFF]"
        }`}
      >
        {isMine ? (
          <>
            <div className="absolute left-[12px] top-1/2 -translate-y-1/2">
              <BubbleAvatar avatarUrl={avatarUrl} senderName={senderName} />
            </div>

            <div className="absolute bottom-[11px] left-[66px] text-[11px] font-medium leading-none tabular-nums tracking-wide text-white/90">
              {formatMediaDuration(safeCurrentTime)}
            </div>

            <button
              type="button"
              onClick={() => void togglePlayback()}
              disabled={!isReady}
              className="absolute right-[18px] top-1/2 z-10 flex h-[40px] w-[30px] -translate-y-1/2 items-center justify-center bg-transparent text-white outline-none transition hover:opacity-80 active:scale-95 disabled:cursor-wait disabled:opacity-45"
              aria-label={
                isPlaying ? "Pause voice message" : "Play voice message"
              }
              aria-pressed={isPlaying}
            >
              {icon}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void togglePlayback()}
              disabled={!isReady}
              className="absolute left-[18px] top-1/2 z-10 flex h-[40px] w-[30px] -translate-y-1/2 items-center justify-center bg-transparent text-[#111111] outline-none transition hover:opacity-80 active:scale-95 disabled:cursor-wait disabled:opacity-45"
              aria-label={
                isPlaying ? "Pause voice message" : "Play voice message"
              }
              aria-pressed={isPlaying}
            >
              {icon}
            </button>

            <div className="absolute bottom-[11px] right-[62px] text-[11px] font-medium leading-none tabular-nums tracking-wide text-[#4B5563]">
              {formatMediaDuration(safeCurrentTime)}
            </div>

            <div className="absolute right-[11px] top-1/2 -translate-y-1/2">
              <BubbleAvatar avatarUrl={avatarUrl} senderName={senderName} />
            </div>
          </>
        )}

        <div
          ref={sliderRef}
          role="slider"
          aria-label="Voice message progress"
          aria-valuemin={0}
          aria-valuemax={Math.max(Math.floor(safeDuration), 0)}
          aria-valuenow={Math.floor(safeCurrentTime)}
          tabIndex={0}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            isDraggingRef.current = true;
            setIsDragging(true);
            seekFromClientX(event.clientX);
          }}
          onPointerMove={(event) => {
            if (isDraggingRef.current) {
              seekFromClientX(event.clientX);
            }
          }}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowUp") {
              event.preventDefault();
              seekBy(isMine ? -5 : 5);
            }

            if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
              event.preventDefault();
              seekBy(isMine ? 5 : -5);
            }

            if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              void togglePlayback();
            }
          }}
          className={`absolute top-[17px] h-[38px] cursor-pointer touch-none select-none outline-none ${
            isMine ? "left-[104px] right-[60px]" : "left-[60px] right-[96px]"
          }`}
        >
          <div
            ref={waveformRef}
            className={`h-full w-full pointer-events-none ${
              isMine
                ? "[filter:drop-shadow(0_0_5px_rgba(155,238,255,0.7))] [transform:scaleX(-1)]"
                : ""
            }`}
          />

          {isDragging ? (
            <span
              className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_0_2px_rgba(35,200,243,0.18)] ${isMine ? "bg-white" : "bg-[#23C8F3]"}`}
              style={{
                left:
                  safeDuration > 0
                    ? `${isMine ? 100 - (safeCurrentTime / safeDuration) * 100 : (safeCurrentTime / safeDuration) * 100}%`
                    : isMine
                      ? "100%"
                      : "0%",
              }}
              aria-hidden="true"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function VideoMessagePlayer({ media }: { media: MediaState }) {
  const { settings } = useAppSettings();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlaybackError, setHasPlaybackError] = useState(false);
  const frameClassName = getSelectedFrameClasses(settings.profileFrameStyle);

  async function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      await video.play();
      setIsPlaying(true);
      return;
    }

    video.pause();
    setIsPlaying(false);
  }

  return (
    <div className="mt-2 flex">
      <button
        type="button"
        onClick={() => void togglePlayback()}
        className="relative h-60 w-60 bg-transparent p-0"
        aria-label="Play video message"
      >
        <div
          className={`absolute inset-0 overflow-hidden bg-black ${frameClassName}`}
        >
          {hasPlaybackError ? (
            <div className="flex h-full w-full items-center justify-center px-5 text-center text-sm font-semibold text-white/85">
              Could not play this video.
            </div>
          ) : (
            <video
              key={media.objectUrl}
              ref={videoRef}
              src={media.objectUrl}
              preload="metadata"
              playsInline
              onLoadedMetadata={() => setHasPlaybackError(false)}
              onError={() => {
                setHasPlaybackError(true);
                setIsPlaying(false);
              }}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              className={`h-full w-full object-cover ${
                settings.profileFrameStyle === "curved-rhombus"
                  ? "-rotate-45 scale-150"
                  : ""
              }`}
            />
          )}
        </div>

        {!isPlaying && !hasPlaybackError ? (
          <span className="absolute bottom-2 left-1/2 z-10 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full bg-white/90 text-sm text-black shadow">
            ▶
          </span>
        ) : null}
      </button>
    </div>
  );
}

export default function SecureMediaPreview({
  url,
  fileName,
  fileSize,
  mediaKind,
  mimeType,
  isMine,
  avatarUrl,
  senderName,
}: SecureMediaPreviewProps) {
  const [media, setMedia] = useState<MediaState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const resolvedMediaKind = getResolvedMediaKind(mediaKind, mimeType);
  const displayFileName = fileName || "download";

  useEffect(() => {
    let isActive = true;
    let nextObjectUrl = "";

    async function loadMedia() {
      try {
        if (!url) {
          throw new Error("Media URL is missing.");
        }

        setIsLoading(true);
        setErrorMessage("");

        const token = getStoredAccessToken();
        const mediaUrl = normalizeMediaUrl(url);

        const response = await fetch(mediaUrl, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        if (!response.ok) {
          throw new Error("Could not load media.");
        }

        const blob = await response.blob();

        const mediaFile = {
          blob,
          fileName: displayFileName,
          mimeType: blob.type || mimeType || "application/octet-stream",
        };

        nextObjectUrl = URL.createObjectURL(mediaFile.blob);

        if (isActive) {
          setMedia({
            objectUrl: nextObjectUrl,
            fileName: mediaFile.fileName,
            mimeType: mediaFile.mimeType,
          });
        }
      } catch (error) {
        console.error(error);

        if (isActive) {
          setErrorMessage(
            error instanceof Error ? error.message : "Could not load media.",
          );
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    if (resolvedMediaKind === "file") {
      setMedia(null);
      setIsLoading(false);
      setErrorMessage(url ? "" : "Attachment unavailable.");
      return;
    }

    void loadMedia();

    return () => {
      isActive = false;

      if (nextObjectUrl) {
        URL.revokeObjectURL(nextObjectUrl);
      }
    };
  }, [displayFileName, mimeType, resolvedMediaKind, url]);

  if (errorMessage) {
    if (resolvedMediaKind === "file") {
      return (
        <FileAttachmentCard
          fileName={displayFileName}
          fileSize={fileSize}
          mimeType={mimeType}
          sourceUrl={url}
          errorMessage={errorMessage}
          isMine={isMine}
        />
      );
    }

    return (
      <div
        className={`mt-2 rounded-2xl px-3 py-2 text-sm ${
          isMine ? "bg-white/15 text-white" : "bg-red-50 text-red-600"
        }`}
      >
        {errorMessage}
      </div>
    );
  }

  if (isLoading || !media) {
    if (resolvedMediaKind === "file") {
      return (
        <FileAttachmentCard
          fileName={displayFileName}
          fileSize={fileSize}
          mimeType={mimeType}
          sourceUrl={url}
          isMine={isMine}
        />
      );
    }

    return <LoadingMediaSkeleton isMine={isMine} />;
  }

  if (resolvedMediaKind === "image" || media.mimeType.startsWith("image/")) {
    return (
      <a
        href={media.objectUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-2 block"
      >
        <div className="relative h-52 w-52 overflow-hidden rounded-2xl">
          <Image
            src={media.objectUrl}
            alt={media.fileName}
            fill
            sizes="208px"
            className="object-cover"
            unoptimized
          />
        </div>
      </a>
    );
  }

  if (resolvedMediaKind === "audio" || media.mimeType.startsWith("audio/")) {
    return (
      <VoiceMessagePlayer
        key={media.objectUrl}
        media={media}
        isMine={isMine}
        avatarUrl={avatarUrl}
        senderName={senderName}
      />
    );
  }

  if (resolvedMediaKind === "video" || media.mimeType.startsWith("video/")) {
    return <VideoMessagePlayer key={media.objectUrl} media={media} />;
  }

  return (
    <FileAttachmentCard
      fileName={media.fileName}
      fileSize={fileSize}
      mimeType={media.mimeType}
      objectUrl={media.objectUrl}
      sourceUrl={url}
      isMine={isMine}
    />
  );
}
