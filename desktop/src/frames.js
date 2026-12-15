// What the window takes from a page in a frame, before any of its scripts (`told::FRAME_MANNERS`): a connection to a
// machine of its choosing. A frame's policy says where it may fetch from, and none says whom it may call (`webrtc` in a
// policy is known to no web view the window has), so a page shown in one could hand out what it was shown. The app's own
// page keeps it. Run in every frame, a frame in a frame too.
(() => {
  if (window.top === window) return;
  for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCIceTransport', 'RTCDtlsTransport', 'RTCSctpTransport', 'RTCDataChannel']) {
    try {
      delete window[name];
    } catch {
      // Held fast by the web view: covered instead.
    }
    if (name in window) Object.defineProperty(window, name, { value: undefined, writable: false, configurable: false });
  }
})();
