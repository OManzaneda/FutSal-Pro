export const isFullscreenActive = (): boolean => {
  if (typeof document === 'undefined') return false;
  return !!(
    document.fullscreenElement ||
    (document as any).webkitFullscreenElement ||
    (document as any).webkitCurrentFullScreenElement ||
    (document as any).mozFullScreenElement ||
    (document as any).msFullscreenElement
  );
};

export const isFullscreenSupported = (): boolean => {
  if (typeof document === 'undefined') return false;
  return !!(
    document.fullscreenEnabled ||
    (document as any).webkitFullscreenEnabled ||
    (document as any).mozFullScreenEnabled ||
    (document as any).msFullscreenEnabled ||
    document.documentElement.requestFullscreen ||
    (document.documentElement as any).webkitRequestFullscreen
  );
};

export const requestFullscreen = async (elem?: HTMLElement): Promise<boolean> => {
  if (typeof document === 'undefined') return false;
  const target = elem || document.documentElement;

  try {
    if (target.requestFullscreen) {
      await target.requestFullscreen();
      return true;
    } else if ((target as any).webkitRequestFullscreen) {
      await (target as any).webkitRequestFullscreen();
      return true;
    } else if ((target as any).webkitRequestFullScreen) {
      await (target as any).webkitRequestFullScreen();
      return true;
    } else if ((target as any).mozRequestFullScreen) {
      await (target as any).mozRequestFullScreen();
      return true;
    } else if ((target as any).msRequestFullscreen) {
      await (target as any).msRequestFullscreen();
      return true;
    }
  } catch (error) {
    console.warn("Could not enter fullscreen:", error);
    return false;
  }
  return false;
};

export const exitFullscreen = async (): Promise<boolean> => {
  if (typeof document === 'undefined') return false;

  try {
    if (document.exitFullscreen) {
      await document.exitFullscreen();
      return true;
    } else if ((document as any).webkitExitFullscreen) {
      await (document as any).webkitExitFullscreen();
      return true;
    } else if ((document as any).webkitCancelFullScreen) {
      await (document as any).webkitCancelFullScreen();
      return true;
    } else if ((document as any).mozCancelFullScreen) {
      await (document as any).mozCancelFullScreen();
      return true;
    } else if ((document as any).msExitFullscreen) {
      await (document as any).msExitFullscreen();
      return true;
    }
  } catch (error) {
    console.warn("Could not exit fullscreen:", error);
    return false;
  }
  return false;
};

export const toggleFullscreen = async (elem?: HTMLElement): Promise<boolean> => {
  if (isFullscreenActive()) {
    return !(await exitFullscreen());
  } else {
    return await requestFullscreen(elem);
  }
};
