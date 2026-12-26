/** Narrower than this a book covers the whole site. */
export const FULL_BELOW = 820

/**
 * Hide the browser's own chrome on a phone. Browsers allow it only inside a user gesture, so call it from the tap that opens
 * the book. It does nothing on a wide screen, or where the browser has no full screen for pages (iPhone).
 */
export const enterFullscreen = (below = FULL_BELOW): void => {
  if (window.innerWidth < below) void document.documentElement.requestFullscreen?.()?.catch(() => {})
}

export const leaveFullscreen = (): void => {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
}
