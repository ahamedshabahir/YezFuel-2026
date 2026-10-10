export function mountAboutVideo(root) {
  const video = root.querySelector('video');
  const abort = new AbortController();
  let visible = false, disposed = false;
  // The property as well as the attribute is needed for inline autoplay in Safari.
  video.muted = video.defaultMuted = true;
  const sync = () => {
    if (disposed || !visible || document.hidden) {
      video.pause();
      return;
    }
    video.play()?.then(() => {
      // A delayed play promise must not restart a video that has left the view.
      if (disposed || !visible || document.hidden) video.pause();
    }).catch(() => { /* Native autoplay restrictions must not interrupt scrolling. */ });
  };
  video.pause();
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(video);
  video.addEventListener('loadeddata', sync, {signal:abort.signal});
  document.addEventListener('visibilitychange', sync, {signal:abort.signal});
  return {destroy(){
    disposed = true;
    observer.disconnect();
    abort.abort();
    video.pause();
  }};
}
