// Tiện ích xử lý chế độ toàn màn hình, hỗ trợ cả các tiền tố trình duyệt (webkit/moz/ms)

type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

export const getFullscreenElement = (): Element | null => {
  if (typeof document === 'undefined') return null;
  const doc = document as FsDocument;
  return (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement ||
    null
  );
};

export const isInFullscreen = (): boolean => !!getFullscreenElement();

export const exitFullscreenSafely = async (): Promise<void> => {
  if (typeof document === 'undefined' || !isInFullscreen()) return;
  const doc = document as FsDocument;
  try {
    if (doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    } else if (doc.mozCancelFullScreen) {
      await doc.mozCancelFullScreen();
    } else if (doc.msExitFullscreen) {
      await doc.msExitFullscreen();
    }
  } catch {
    // Trình duyệt có thể từ chối, bỏ qua
  }
};
